# Part B: the catalog, the display values, settings, and unread fields

`E` = `extensions/pi-claude-marketplace`, at HEAD 3211f53. "Observed" = run in Claude Code 2.1.358 in the sandbox. "Prototype" = a strict reader that I built in my worktree and ran. Scripts and outputs are in `/tmp/claude-0/s/516178347256/scratchpad/p5/research/{ccB,partsB}/`.

## What to know first

Contradictions with 05-CONTEXT.md and with settled decisions:

1. **`experimental` is not always ignored.** A wrong `experimental` is. A wrong `experimental.themes`, `.monitors`, `.outputStyles`, `.syntaxHighlighting`, or `.evals` refuses the entry and `plugin.json`.
2. **More fields refuse.** Entry: also `$schema`, `types`, `headers`, `headersHelper`. `plugin.json`: also `defaultEnabled`, `userConfig`, `types`. Left out of the catalog: also names with a control or bidi character. `null` is a wrong type everywhere.
3. **Claude Code checks the text of a path, not only its type.** `"skills": ["./a", "../b"]` refuses the entry. D-PG4-01 (from 2.1.323) says that such a plugin installs with a warning. Question 1.
4. **`manifest.plugin.settings` cannot become shipped in this phase.** The gate forbids it while the kind exists. The row must wait for PAGT-07.
5. **The two link items of Claude Code's screen differ between its tabs.** Before an install, `View repository` opens the plugin's source and not the `repository` field. The installed tab uses both fields.
6. **`{invalid manifest}` with a cause does not happen by itself.** The one entry fault that we isolate today (`dependencies`) and a malformed `plugin.json` read `{unsupported source}` in `list` and `info`, and the `(unavailable)` row of `install` has no cause line at all.

Also: author text reaches the terminal uncleaned today; `submodule-selection.ts` is a second reader of `marketplace.json`; the official catalogs break no rule; the fixtures can change first, by script.

## Findings

### 1a. What Claude Code 2.1.358 checks (observed in the sandbox, 2026-12-27)

Scripts and outputs: `p5/research/ccB/{be,bn,bs,bk}.py` and `*.out`, and the earlier `p5/cc/bad-*.out`.

**Top level.** D-CPL5-08's list is right. Four additions:

- `owner.name` of two spaces is accepted. Only the empty text is refused.
- `owner.email` that is no address and `owner.url` that is no URL are accepted. Only a non-text value is refused.
- A top-level `strict` of any type is accepted. Our `MARKETPLACE_SCHEMA` refuses a non-boolean today (`E/domain/manifest.ts:35`), so that check must go. Nothing reads the value.
- `null` is a wrong type everywhere: `description: null` refuses the catalog.

**Entry, refused when the type is wrong.** The message is `This plugin's marketplace entry is invalid: <path>: <fault>`.

| Field | Accepted shape |
|---|---|
| `source` | text that starts with `./` (or a bare word under `pluginRoot`), or a known source object |
| `strict`, `defaultEnabled` | boolean |
| `description`, `version`, `displayName`, `category`, `license`, `repository`, `$schema` | text, the empty text included |
| `tags`, `keywords` | list of texts |
| `homepage` | text that `new URL()` can parse. `""` and `example.com` are refused. `javascript:alert(1)` and `mailto:a@b` pass |
| `author` | object with a non-empty text `name`; `email` and `url` are texts when present; other keys pass |
| `dependencies` | list of texts or objects. `[5]` and `["a b"]` are refused. `{"name":"x","version":5}` passes |
| `settings` | object |
| `userConfig` | object of option objects, each with a known `type` |
| `types` | text of the form `./....d.ts` |
| `headers`, `headersHelper` | object of texts; text |
| `commands` | path text, list of path texts, or an object of command objects. `{}` and `[]` pass |
| `agents` | path text that ends in `.md`, or a list of them. `[]` passes, `{}` does not |
| `skills`, `outputStyles`, `workflows` | path text or a list. `[]` passes, `{}` does not |
| `hooks` | `.json` path, object, or a list of both. `{}` and `[]` pass. **An unknown event name, or the `{"hooks":{…}}` wrapper, refuses the entry.** The same value in `plugin.json` is accepted |
| `mcpServers`, `lspServers` | path, object, or a list. `{}` passes. A server with no usable `command` or `url` refuses the entry |
| `themes`, `monitors`, and `experimental.{themes,monitors,outputStyles,syntaxHighlighting,evals}` | path, list, or (for `monitors`) a list of objects; `syntaxHighlighting` is an object |
| `channels` | list of objects with a text `server` |

Every path text must start with `./`.

**Entry, ignored when the type is wrong:** `engines`, `optionalDependencies`, `metadata`, `experimental` itself (not its keys), `network`, `binaries`, `bin`, `relevance`, `icon`, `supportUrl`, `capabilities`, `subagentStatusLine`, top-level `evals` and `syntaxHighlighting`, and every unknown key.

**Entry, left out of the catalog:** no object, no `name`, a `name` that is no text or empty, and a `name` with a space, **a control character (tab, line break, ESC), or a bidirectional formatting character (U+202E)**. Listed as they are: U+200B, a no-break space, `a/b`, `..`, `.hid`, `-dash`, `a@b`, `a:b`, `é-x`, `__proto__`, and 200 letters. An install of a name outside `[A-Za-z0-9][A-Za-z0-9._-]*` fails there because the id is invalid.

**`plugin.json`, refused:** `name` (missing, empty, or with a space), a non-text `version`, a wrong `dependencies`, `settings`, `defaultEnabled`, `userConfig`, `types`, a wrong component field (the shapes above, except that `hooks` may hold unknown keys), and a wrong `experimental.<kind>`.

**`plugin.json`, ignored:** a wrong `displayName`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, `optionalDependencies`, `$schema`, `strict`, `headers`, `headersHelper`, `network`, `binaries`, `bin`, `icon`, and unknown keys.

**`metadata.pluginRoot`.** `plugins`, `./plugins`, and `./plugins/` are equal. `.` and `./` name the marketplace root, so `"formatter"` means `./formatter`. `""`, `../out`, `/abs/plugins`, and `./plugins/../plugins` count as absent. `team/x` stays refused. `list --available` prints the rewritten source (`./plugins/formatter`).

### 1b. Our reader today, and what each surface shows

`E/domain/manifest.ts` is the only reader of `marketplace.json`, with one exception: `E/domain/submodule-selection.ts:234-262` reads the raw text a second time to choose submodules. Its header says that "Pi's manifest has no such field" as `metadata.pluginRoot`. That sentence becomes wrong with this phase: a bare word under `pluginRoot` must count there as a plugin path too, or the submodule that holds the plugin is not fetched. Both readers must call one function for the root and the rewrite.

`loadMarketplaceManifestUncached` parses the file, keeps `comparisonJson` (the text before any change), replaces an entry with bad `dependencies` by a stub, checks the whole document with one TypeBox validator, and refuses a repeated name. One wrong field in one entry therefore refuses the catalog today, unless that field is `Type.Unknown()` in `E/domain/components/plugin.ts:74-97`. Typed today: `name`, `description`, `version`, `defaultEnabled`, `mcpServers`.

`comparisonJson` goes into `state.json` as `lastSuccessfulManifest`, and `marketplace update` compares it with the next text (`E/orchestrators/marketplace/update.ts:582,613`). It holds the author's text, not our reading of it, so no state changes when this phase changes the reader. Keep it that way.

What relies on an entry's identity or shape:

- **Identity.** `readCatalogFacts` maps entry objects to positions (`E/orchestrators/plugin/candidate-facts.ts:138`). The rewritten or refused entries are made once, in the cached loader, so the objects stay the same between two reads. A caller that copies an entry loses the cache for it and reads the files.
- **`entry.source`.** `parseEntrySource(entry.source)` is called at about 20 places (list in section 3). So `pluginRoot` has to be applied in the loader, by writing `./<root>/<word>` into the entry. No caller then needs to know the field.
- **A second check of an entry.** `E/orchestrators/reconcile/convergence.ts:480` runs `PLUGIN_ENTRY_VALIDATOR` again. A stub must pass it, or a refused entry reads there as "not declared".
- **The name.** `preflightStages` calls `assertSafeName(entry.name)` (`plugin-resolver.ts:660`), which throws. So a listed name such as `a/b` or `..` gives a `failed` fact and an unavailable row, and no file name is built from it. That stays correct with the wider rule for listed names.
- **The number.** `offeredPluginCount` (`E/edge/marketplace-counts.ts:31`) counts `manifest.plugins.length`. Left-out entries lower the count, and refused ones stay in it, as upstream.

**A refused entry on each surface** (prototype, real Pi, `strict: "yes"` on `alpha`, `bravo` good):

| Command | `alpha` not installed | `alpha` installed before its entry broke |
|---|---|---|
| `list` | `⊘ alpha (unavailable) {invalid manifest}`; `bravo` is available | `● alpha v1.0.0 (installed)` |
| `search alpha` | `⊘ alpha@tools [user] (unavailable) {invalid manifest}` | not run |
| `info` | `(unavailable) {unsupported source}` and `components: not resolved`: **wrong until `info.ts:1635` changes** | `● alpha v1.0.0 (installed) {unsupported source}` plus its recorded skills: the reason is wrong too |
| `install` | `⊘ alpha (unavailable) {invalid manifest}`, and **no text says which field** | - |
| `update` | - | `⊘ alpha v1.0.0 (skipped) {no longer installable}` |
| `reinstall` | - | `⊘ alpha (skipped) {no longer installable}` |
| `pending`, `apply` | - | nothing to change |
| `uninstall` | - | works |

`install bravo@tools` works. Its row and the counts of the other surfaces do not change. `list`'s tally still says `2 successes`, as it does for every unavailable plugin today. Not run: `import`, tab completion, `browse`, and the LLM tools. From the code they follow the same fact: completion maps it to "unavailable" (`classifyPluginFact`), the tool and `browse` take `list`'s rows, and `import` installs through the install ledger.

So two places need work beyond the reader: the block at `info.ts:1635`, and a cause for `install` and `update`. `PluginUnavailableMessage` (`notification-types.ts:635`) has no field for it. `info` can show the text as its first note, which `refusal` does already for a strict conflict.

### 1c. The official catalogs pass

I ran the prototype reader with every rule of 1a, the path rules included, over the copy of `claude-plugins-official` on this machine and over the pinned e2e fixture (`test/e2e/_fixtures/6196a61…/marketplace.json`):

| Catalog | Entries | Refused | Left out |
|---|---|---|---|
| `claude-plugins-official`, current copy | 316 | 0 | 0 |
| e2e fixture | 4 | 0 | 0 |
| `plugin.json` files in the current copy | 57 | 0 | - |

So the full rules cost no user of the official catalog anything. Of its 316 entries, 316 have a description, 300 a homepage, 234 an author, 15 a `displayName`, 13 `strict`, 12 `lspServers`, 3 `skills`. Other marketplaces are unverified: there is no copy here, and I had no network.

### 1d. One question that the context leaves open: the text rules of a path

"Wrong type" is narrower than what Claude Code refuses. A path must also start with `./`, an agent path must end in `.md`, and a hooks, MCP, LSP, or monitors path in `.json`. Observed: `"skills": ["./s", "../outside"]` in an entry refuses the entry, and so does `"agents": "./agents"`. `"./../outside"` passes the check.

This contradicts D-PG4-01, which says that a root-source entry with a listed path `../outside` still installs with a warning. That was read from 2.1.323. In 2.1.358 it is true only for `./../outside`.

My recommendation is to take the text rules too, in the entry and in `plugin.json`: they are the behavior of the program, no official plugin breaks them, and one rule is easier to explain than two. It costs eight scenarios and about 70 unit tests, most of them fixtures that omit `./` (section "What pins"). Without it, the two programs differ in which plugins install.

### 2. The fixtures

**A script does the work.** `/tmp/claude-0/s/516178347256/scratchpad/p5/research/partsB/add-owner2.mjs <root> --write` reads each test file as a TypeScript syntax tree and each feature file as text. Copy it into the root of the checkout to run it, because it imports `typescript`. Then run Prettier on the changed `.ts` and `.json` files. Result in my worktree:

- 109 files, 328 owners, 16 names, 827 lines added and 217 removed (Prettier wraps lines). `tsc --noEmit` is clean.
- 82 unit test files, 4 shared helpers under `test/orchestrators/`, 14 files under `test/integration/`, 3 feature files, and 6 JSON fixtures.
- Two helpers get the owner once and not at each call: `seedPathMarketplace` in `test/orchestrators/plugin/info.test.ts:482` (220 catalogs) and `seedMarketplace` in `test/orchestrators/plugin/list-flow.test.ts:367` (113 catalogs). The first version of the script edited each call: 716 owners and 1,425 lines, and `tsc` failed.

**The changed fixtures pass on today's code.** I ran the 83 unit test files that the first version of the script changed, one at a time, without the prototype: 7,312 tests pass, 14 fail. Twelve of them fail in this container without any change too (they need real ssh, `github.com`, or a git setting: `bootstrap` 5, `marketplace/shared` 2, `install-flow-ledger` 2, `register` 1, `update-preflight` 1, `apply` 1). The other two were in `clone-cache.test.ts`, which compares the bytes of a `plugin.json` that had got a name; the final version of the script leaves that text alone, and the file passes. I ran the final version with the prototype only. So the fixture change can be its own first commit, with today's reader still in place.

**What the script leaves for the hand:**

- `test/orchestrators/reconcile/convergence.test.ts:91` and `pending.test.ts:1160`: a helper writes `plugin.json` from parts with no `name`. One line each fixes 74 tests.
- `test/orchestrators/plugin/install-flow-cascade-context.test.ts:94`: a helper spreads the catalog into `JSON.stringify`. One line fixes 6 tests.
- Five tests of `info.test.ts` (286, 287, 288, 290, 291) and three of `plugin-resolver.test.ts` (MANF-01, MANF-02, "falls through a non-directory wrapper") write a nameless `plugin.json` inline.

- `test/domain/manifest-cache.test.ts` needs nothing: it tests an injected loader, not the reader.
- `test/domain/manifest.test.ts` needs new expectations, not only an owner. Its type tests (lines 16-40) and its "accepts" cases state today's schema.

**The other places:**

- `features/`: 172 inline catalogs, 24 without an owner. 22 get one: 20 in `features/marketplace/update.feature:440-524`, `features/plugin/apply.feature:225`, `features/plugin/import.feature:16`. The two in `features/plugin/configuration.feature:329,341` are config text and stay.
- `features/lib/path-marketplace.ts`, `published-marketplace.ts`, and `git-marketplace.ts` write an owner already, and `writePluginFiles` writes a name.
- `test/integration`: covered by the script. `test/e2e` (`packaged-extension.test.ts:42`, `adapter-detection-rpc.test.ts:95`, the pinned fixture), `test/live-uat` (`manifest-absence-canary.mjs:180`, `search-timing.mjs:219`, `workflow-storage-canary.mjs:135`): all have an owner already. `scripts/` writes no catalog.

### 3. The display values

**Today.** Every surface takes the text from the entry only, and none cleans it.

| Surface | Name | Version | Description |
|---|---|---|---|
| `list`, not installed | entry | fact (`plugin.json`, then entry) | `entry.description` (`list-candidate-row.ts:43`) |
| `list`, installed or off | record | record | `entry.description` (`list-installed-row.ts:260`); none when the catalog dropped the plugin |
| `search` | entry | as `list` | ranks `entry.displayName` and `entry.description` (`list-flow.ts:344-380`); its rows are `list`'s rows |
| `info`, before and after an install | entry | entry or record | `entry.description` (`info.ts:1626`), wrapped to 66 columns |
| `info`, dropped by the catalog | record | record | none (`buildStateOnlyInstalledRow`, `info.ts:~2110`) |
| `browse` | row of `list` | row of `list` | never shown; the second column is the version or the state |
| tool `pi_claude_marketplace_plugin_list` | row of `list` | row of `list` | not in the text; in `details`, because these are `list`'s rows |
| the MCP server description | - | - | `plugin.json` first (`resolveDescription`, ANAME-06). Keep it |

**Where the values can come from with no extra read.** `resolveStrict` parses `plugin.json` in `readManifest` (`plugin-resolver.ts:~400-460`), and `list` runs it for each entry whose fact is not in the cache. So the resolver can hand out the display values of `plugin.json` with its result. `info` reads `plugin.json` itself (`readOwnManifestDependencies`, `info.ts:~780`), also for an unavailable plugin.

**The own reader of `info` has no containment check.** It joins the path and reads it (`readManifestCandidate`, `info.ts:~712`). The resolver goes through `locateManifestCandidate` (`E/domain/manifest-containment.ts`), which refuses a link that leaves the plugin. While `info` read only `dependencies`, a linked file could leak little. When it shows texts, `.claude-plugin/plugin.json -> /some/file.json` puts strings of a file outside the plugin on the screen. So this phase must send `info` through `locateManifestCandidate`. The comment at `info.ts:~770` that limits the exception to `dependencies` "ONLY" (D-01-32) needs an amendment by D-CPL5-05.

**The status cache.** A fact holds no author text except `version` (D-PS-13). For the fallback it must also hold `displayName` and `description` of `plugin.json`, each only when the entry lacks it. Nothing else: author, links, and the rest are shown for one plugin at a time, which reads its own file.

- Format number: `schemaVersion` 9 becomes 10 (`E/shared/completion-cache.ts:97` and the writer). A file of format 9 is then ignored and rebuilt. `test/shared/completion-cache.test.ts` holds the number.
- Size: the cache keeps no fact whose version is longer than 256 characters (`LONGEST_KEPT_VERSION`). The same rule serves here: no fact is kept when `displayName` is longer than 256 or `description` longer than 1,024 characters. The plugin files are then read each time, and the shown text is the same.
- `failed` and `cold` facts carry no texts. The row then shows the entry's values only. No network (NFR-5).
- D-PS-15 stays: `list` and `search` of a marketplace in a local folder never use the cache.

**What it costs.**

Measured in this container (4 cores), Node 24:

| Case | Time |
|---|---|
| 316 plugins in a local folder, each fact read from the files | 544-624 ms |
| the same 316, one more read and parse of `plugin.json` each | 41-43 ms |
| 5,000 plugins, first search with nothing cached | 10.9 s |
| 5,000 plugins, search after the catalog changed, today | 34 ms (`quartz relay`), 69 ms (`e`) |
| the same with the fallback values in the ranking | 9.0 s, 8.9 s |
| 5,000 plugins, search with a current cache, today / with the fallback | 15.0 / 19.9 ms, budget 150; `e` 15.9 / 22.7 ms, budget 300 |

The numbers come from `test/live-uat/search-timing.mjs`. **That script fails at HEAD**: its Pi stub has no `registerMessageRenderer`. I added two lines in my copy. The plan has to fix it, because SPD-02 is proven with it. The budgets hold; the state "after a catalog change" has no budget, and it gets slower by the time that one `list` takes. In the official catalog only 55 of 316 entries have a relative source, and the others read no file until they are cloned, so there the first search costs about 0.1 s more (calculated, not measured).

- `list` pays nothing more: it resolves each entry already.
- `search` pays. Its first pass ranks every candidate and reads no plugin file (SPD-01). A match in a `displayName` or `description` that stands only in `plugin.json` needs the fact of each entry that lacks one of the two. Almost every entry lacks a `displayName` (301 of the 316 official ones), so the first search on a cold cache costs what one `list` costs, and later ones read the cache. For a marketplace in a local folder every search costs that (D-PS-15).
- SPD-01 in `.planning/codebase/ARCHITECTURE.md` and `docs/output-catalog.md:630` ("A search reads the files of no plugin that it does not show while the status cache is current") stays true for a current cache. Two unit tests change: `test/orchestrators/plugin/search.test.ts:~1484` ("SPD-01: a search with a limit of one keeps the fact of the row it shows and of no other match") and its neighbour before it.

**Cleaning.** Author text reaches the terminal raw today. I ran the renderers with such texts (`partsB/esc.mts`): the description of a `list` row and of `marketplace info` keeps ESC, BEL, U+202E, a line break, and an OSC 8 link; the wrapped description of `info` loses only the line break; the version keeps everything. `strip-ansi` stands nowhere on this path. Four cleaners exist, each for its own case: `compactOutput` (`shared/child-output.ts`), `showHiddenCharacters` (`shared/hidden-characters.ts`), `printable` (`notification-mcp.ts`), `terminalSafeHookNotice` (`notification-resolve.ts`). Claude Code drops ESC sequences and BEL, and turns a line break, a tab, and U+202E into a space.

A cleaned text is not yet a safe link. `homepage` accepts `javascript:alert(1)` and `mailto:` in Claude Code, a terminal makes a clickable link of a bare `https://…`, and a host name can hold look-alike letters. So a link takes a second step: `new URL(text)`, only `http:` and `https:`, no user name or password, and the shown text is `.href`, which writes the host in punycode and percent-encodes spaces and control characters.

**The new lines.** All labels are lower case, as `requires:` and `dependencies:` are.

`info` (`renderPluginInfo`, `E/shared/notification-grammar.ts:~985-1040`; fields on `PluginInfoRowBase`, `notification-types.ts:~1191`). The new lines stand after the description and before the clone note:

```text
● acme [user] <no autoupdate>
  ○ alpha v1.0.0 (available)
    Formats code on every save.
    display name: Alpha Tools
    author: Ann Author <ann@example.com> (https://ann.example/)
    homepage: https://example.com/alpha
    repository: https://github.com/acme/alpha
    license: MIT
    keywords: format, style
    category: development
    tags: beta, tools
    skills: format
    note: plugin.json has fields that have no effect here: contributes, logo
```

A line stands only when its value exists. `display name:` is left out when it equals the plugin's name. The line for the component prefix (part A) belongs directly above `skills:`.

`list` and `search` (`composeRowTailLines`, `notification-grammar.ts:~1247`): the display name stands before the description in the one line under the row, with the separator that `browse` uses already, and the 66-column cut runs over the whole line:

```text
  ○ alpha v1.0.0 (available)
    Alpha Tools -- Formats code on every save.
```

With no description the line is `    Alpha Tools`. With no display name nothing changes, so no byte in the output catalog changes for a plugin without one.

`browse` rows (`buildPluginsList`, `plugin-browser.ts:~385`): `[available] Alpha Tools` and `1.0.0`. The `value` of the item stays the plugin's name, because two plugins can have one display name, and `pluginsByName` finds the plugin by it. pi-tui cuts the first column at 30 columns, so a long display name loses its end there.

`browse` action screen (`showActions`, `plugin-browser.ts:~415`): `rebuild` takes text lines between the title and the list.

```text
 Action: Alpha Tools
 alpha @ acme
 Version: 1.0.0
 Author: Ann Author
 Formats code on every save.
 Homepage: https://example.com/alpha
 Repository: https://github.com/acme/alpha
→ Install   install alpha@acme (choose scope next)
  Info      info alpha@acme --scope user
```

With no display name the title stays `Action: alpha @ acme`, so the scenarios of today keep their text, and the line under it is left out. Bound the description to 6 lines here, because the screen has no scroll. The author and the links are not in a `list` row: the screen loads them for the one plugin when it opens (a second injected loader beside `pluginLoader`, with the same epoch check), and shows the actions at once.

`notification-json.ts:457` and `:571` and `notification-wire.ts:294-315` and `:~470-500` carry the same values as optional fields: `displayName` on the row of a list, and `displayName`, `author {name, email?, url?}`, `homepage`, `repository`, `license`, `keywords`, `category`, `tags` on the info row. `docs/json-output.md:168` says that a new optional field keeps `schemaVersion` 1. The JSON fields hold the cleaned text too, so a consumer that prints them is as safe as the terminal.

**A plugin that is off, or dropped.** Off: the entry is there, so the same function answers. `list` must then ask for the fact of an installed plugin also when it is off or pinned; today only `upgradeCandidate` asks. Dropped: no entry. `list` shows no description today, and I would leave that. `info` can read the `plugin.json` of the installed copy; I recommend it, because the values are on disk and Claude Code shows them (unverified for a dropped plugin). For a marketplace in a local folder the folder can be gone, and then nothing is shown.

**Two copies.** For a git plugin the offered copy (the mirror) can be newer than the installed one. `list` and `info` show the offered values, as they show the offered description today. No new difference.

### 4. Claude Code's screens

This text can go into `upstream-observations.md`, above the newest section there.

```markdown
## 2.1.358 (2026-12-27)

Fixture: a local marketplace `acme` with 14 entries. `alpha` has its display fields only in `plugin.json`, `beta` and `gamma` have them in both places, `delta` is a bad entry (`strict: "yes"`), `r1` to `r5` have a remote source, `ctl` has control characters in its texts, and `long` has a display name of 150 letters. Terminal: tmux, 120 by 60. Renderer: `/tui` fullscreen. No sign-in, no network.

- Tabs: Plugins, Discover, Installed, Built-in, Marketplaces, Errors.
- A row of Discover has two lines: `❯ [ ] <display name, else name>   <marketplace>`, then the description, cut to one line with `…`. The name is cut at about 53 columns. A remote entry with no description shows the address of its source there. A README is never the description.
- For a relative source, Discover takes the display name and the description of `plugin.json` when the entry has none.
- A bad entry shows only its name in Discover, not its own description. Its details show the name and the marketplace. An install fails with `✘ Couldn't install: This plugin's marketplace entry is invalid: strict: Invalid input: expected boolean, received string`.
- Details before an install, in this order: display name; `Marketplace:`, `Version:` (when known), `Author:` (the name only); the description in full; `Will install:` with `Components will be discovered at installation` or, for a remote source, `Component summary not available for remote plugin`; the trust warning; `Installs <name>@<marketplace>`, only when the display name differs from the name; the items `Install for you (user scope)`, `Install for all collaborators on this repository (project scope)`, `Install for you, in this repo only (local scope)`, `Open homepage`, `View repository`, `Not now`.
- In Discover, `Open homepage` stands only for an `http` or `https` homepage. `View repository` stands only for a plugin with a remote source, and it opens that source. The field `repository` has no effect there.
- A row of Installed: `✔ <display name>   Plugin  <marketplace>`. With no display name anywhere, the row shows the name of `plugin.json`, not the name of the entry (`other`, whose `plugin.json` says `inner`, shows `inner`).
- Details of an installed plugin: display name; `Status:`, `Marketplace:`, `Scope:`, `Version:`, `Author:`; the description; `Installed components:` with one `● Skills: s` line for each kind; `Disable plugin`, `Add to favorites`, `Mark for update`, `Update now`, `Uninstall`, `Open homepage`, `View repository`, `Back to plugin list`. The last two items before the return stand when the merged values have a `homepage` and a `repository`, also for a local source.
- License, keywords, category, tags, and the author's email and URL stand on no screen.
- Search matches the name, the display name, the description, and the marketplace. It does not match keywords, tags, category, license, author, or a README.
- ESC sequences and BEL are dropped from the shown text. In a row, a line break, a tab, and U+202E become one space. In the details, the description keeps its line breaks.
```

Not observed: the same screens for a plugin that is off or that the catalog dropped.

### 5. Settings

**Claude Code 2.1.358** (observed in debug output, `ccB/bs-set.out`, `ccB/bk-merge.out`):

- It reads `settings.json` at the plugin's root first. It keeps `agent` when it is text (the empty text too) and `subagentStatusLine` when it is `{"type": "command", "command": "<text>"}`. It drops every other key.
- When at least one key is left, the file wins **as a whole**. The `settings` of `plugin.json` is then not read, also for a key that the file lacks.
- When no key is left, it reads `settings` of `plugin.json` by the same rule.
- A file that is empty, no JSON, a list, or a number gives a line in the debug log and counts as no file. The plugin loads.
- `settings` of the entry is never read. A wrong type there still refuses the entry, and a wrong type in `plugin.json` refuses the plugin.
- `"agent": null` or a number does not count, so the next place decides.
- `claude plugin validate` calls the plugin's `agent` setting deprecated.

**Our code today.** The kind `settings` stands in three places, all in `E/domain/unsupported-components.ts`: the list of kinds (line ~48), the convention `settings.json` (line ~67), and the check of the fields (`declaresUnsupportedKind`, any value of `entry.settings` or `manifest.settings`). A file `settings.json` with any content makes the plugin partial, because the check only asks whether the file exists. `kindToReason` in `shared/probe-classifiers.ts` turns the kind into `{unsupported component}`. No feature scenario names the kind. Four unit tests do (section "What pins").

**An installed plugin.** The record stores the unsupported kinds. A plugin that was installed with `--partial` for its `settings.json` keeps `settings` in its record, and stays "partially installed", until an update or `reinstall` writes the record again. Say so in the CHANGELOG. I found no reader of the record that recomputes this kind.

### 6. Fields that nothing reads

`claude plugin validate` names an unknown key as `Unknown field 'x'. Claude Code ignores it at load time.` It has no bound: 372 keys gave 359 warnings.

| Field of `plugin.json` | Here, after this phase | In the line? |
|---|---|---|
| `name`, `version`, `description`, `defaultEnabled`, `dependencies`, `userConfig` | read | no |
| `skills`, `commands`, `agents`, `workflows`, `hooks`, `mcpServers` | read | no |
| `displayName`, `author`, `homepage`, `repository`, `license`, `keywords` | read (D-CPL5-05) | no |
| `engines`, `optionalDependencies` | read (part C) | no |
| `lspServers`, `monitors`, `themes`, `outputStyles`, `syntaxHighlighting`, `channels`, `experimental` | an unsupported kind; the reasons of the row name it | no |
| `settings` | a kind when it holds an honored key (D-CPL5-10) | only when it holds none |
| `binaries` | a kind in Anthropic's marketplaces | in every other marketplace |
| `$schema`, `metadata`, `network`, `types` | no effect; Claude Code knows them and does not warn | no |
| `icon`, `documentationUrl`, `supportUrl`, `privacyPolicyUrl`, `termsOfServiceUrl` | for the plugin directory | no |
| `bugs`, `docs`, `privacyPolicy`, `screenshots`, `support` | undocumented; `validate` is silent | no |
| `category`, `tags`, `source`, `strict`, `relevance`, `headers`, `headersHelper`, `id` | belong to the entry; no effect in `plugin.json` | yes |
| `capabilities`, `user_config`, `bin`, `scripts`, `main`, `files`, `logo`, `readme`, and every other key | nothing reads it | yes |

`network` deserves one thought. It lists the hosts that a plugin reaches, and Claude Code 2.1.358 only prints it in `validate`. Naming it as "no effect" would read as a warning about the author's honesty. I leave it out for the reason that the context gives for the directory fields.

**The rule** is a closed list of the names that are not reported (the "no" rows above); every other own key of the parsed object is reported. A new field of Claude Code is then named until somebody adds it to the list, which is the safe direction.

**The line.** One `note:` line, last among the notes:

```text
    note: plugin.json has fields that have no effect here: contributes, logo, scripts
    note: plugin.json has fields that have no effect here: a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, and 990 more
```

The names stand in the author's order. At most 10, each cleaned with `showHiddenCharacters` and cut to 40 characters with `...`, then `, and N more`. One field uses the singular: `plugin.json has a field that has no effect here: logo`. The line needs a `plugin.json` that parses, so it also stands for an unavailable or an installed plugin, and it changes no reason and no severity. `list` says nothing.

### 7. `marketplace info`

`buildBlock` (`E/orchestrators/marketplace/info.ts:~110-140`) builds the message, `renderMarketplaceInfo` (`notification-grammar.ts:637-680`) prints it. New fields on `MarketplaceInfoMessage` (`notification-types.ts:~1158`): `version?: string`, `owner?: {name: string; email?: string; url?: string}`, `leftOutEntries?: number`. The new bytes:

```text
● acme [user] <no autoupdate>
path: /home/user/marketplaces/acme
description: Tools for writing code.
version: 2.1.0
owner: Acme Inc <tools@acme.example> (https://acme.example/)
allowed_marketplaces: ["tools"]
left_out_entries: 2 (an entry needs a name with no spaces or control characters)
```

- `description` is the top-level value, else `metadata.description`; `version` the same. An empty text counts as absent (unverified upstream, because no screen shows it).
- `owner:` always stands, because a catalog without one no longer loads. This changes the bytes of **every** success state of `marketplace info` in `docs/output-catalog.md:3370-3470`, and the scenarios of `features/marketplace/info.feature`. The name is cleaned; the URL follows the rule for links and is left out when it is no `http(s)` address.
- `left_out_entries:` stands only when the number is above 0. The message holds the number, not the names, because an entry is left out for having no usable name.
- `allowed_marketplaces:` keeps its escaping.
- The new order puts `version:` and `owner:` after `description:`, so no existing line moves.
- `marketplace add`, `update`, and `list` print none of this. A user who adds a catalog with left-out entries sees it in `marketplace info` only, as the context says.

A refused catalog keeps today's path: `(failed) {invalid manifest}` with the cause `marketplace.json schema invalid: /owner: …`. TypeBox says `must have required properties owner`. That is clear enough to act on.

### 8. The ledger

| Row | New state | Scenarios | Corrected text |
|---|---|---|---|
| `manifest.plugin.displayName`, `.author`, `.homepage`, `.repository`, `.license`, `.keywords` | `shipped` | S1, S2, S6 | `homepage`: add the note that only `http` and `https` addresses are shown |
| `manifest.plugin.description` | `shipped`; the limit goes | S1, S3, and today's scenario | the limit named `list` and `info` |
| `marketplace.behavior.entry-display-fields-win`, `marketplace.entry.displayName` | `shipped` | S2, S3, S6 | the note "`search` … still shows only its `name`" goes |
| `marketplace.entry.category`, `.tags` | `shipped` | S1 | - |
| `marketplace.field.metadata.description`, `.metadata.version`, `.version`, `.owner` | `shipped` | S9, S10 | the note of `owner` goes |
| `marketplace.field.metadata.pluginRoot` | `shipped` | S12, S13 | the note goes |
| `marketplace.field.plugins` | `shipped` | S7, S8 | - |
| `marketplace.behavior.strict-that-is-not-a-boolean` | `shipped` | S7 | **The text is wrong today.** It says "Leaves out an entry …". Claude Code keeps the entry in its list and refuses the install. New text: "Refuses to install an entry whose `strict` is neither `true` nor `false`, and goes on with the other entries of the catalog." New source: `binary:This plugin's marketplace entry is invalid` |
| `plugin.behavior.unknown-component-kind` | `shipped` | S16 | the note goes. Add: Claude Code names the field in `claude plugin validate`, and here `info` names it |
| `manifest.plugin.binaries` | `not-applicable`, `decision: "D-CPL-07"`, with `why` | - | the note stays. The gate accepts it: the kind `binaries` stays in the list of unsupported kinds, and such a row must not be shipped |
| `manifest.plugin.settings` | **stays `open`**, requirement changes from PMNF-05 to PAGT-07 | - | new note: "A `settings.json` with no honored key has no effect and needs no `--partial`." |

**The last row needs attention.** `componentKindProblems` in `scripts/check-parity-ledger.mjs:336-346` refuses a shipped row for a kind that `UNSUPPORTED_COMPONENT_KINDS` holds, and `settings` stays in that list until Phase 16 runs a plugin's `agent`. The gate also refuses a row that waits for a requirement that is checked off (line 219). So when PMNF-05 is checked off, this row must name PAGT-07.

`npm run parity:render` writes `docs/parity/manifest.md`, `marketplaces.md`, and `plugin-components.md` again.

## Proposed design

### Modules and zones

All new modules are in the zones `domain` and `shared`, which already may be imported by every caller here (`.fallowrc.json`: `domain` imports `shared` only). No new file names a git or network surface, so `NETWORK_SEAMS` does not change.

| File | New or changed | What |
|---|---|---|
| `E/domain/components/plugin.ts` | changed | the TypeBox shapes of an entry and of `plugin.json`, and two checkers |
| `E/domain/manifest.ts` | changed | the walk over the entries, `ENTRY_FAULT`, `leftOut`, the `pluginRoot` rewrite |
| `E/domain/plugin-display.ts` | new | the one function for the display values |
| `E/domain/plugin-settings.ts` | new | the honored settings and their reader |
| `E/domain/manifest-fields.ts` | new | the fields that nothing reads |
| `E/shared/display-text.ts` | new | the cleaner and the link rule |

Each new file needs its paired test with 100% direct coverage.

### The catalog reader

```ts
// domain/components/plugin.ts
export const PLUGIN_ENTRY_SCHEMA = …            // stays as it is: the static type of an entry
export function entryFault(entry: object): string | undefined   // "strict: must be boolean"
export function manifestFault(manifest: unknown): string | undefined

// domain/manifest.ts
export const ENTRY_FAULT: unique symbol
export function entryFaultOf(entry: PluginEntry): string | undefined
export interface MarketplaceManifestDocument { manifest; comparisonJson; leftOutEntries: number }
export function entrySourceUnderRoot(source: unknown, pluginRoot: string | undefined): unknown
export function declaredPluginRoot(document: object): string | undefined
```

Keep the static type of an entry loose (`Type.Unknown()` for the component fields) and put the strict shapes into a second, separate checker. In my prototype I made the static type strict, and `test/domain/component-paths.test.ts` stopped to type-check in 11 places, because it passes wrong values on purpose to a resolver that still has to be safe against them.

Order in the loader, for each item of `plugins`:

1. No object, or no usable name (`""`, no text, a space, `\p{Cc}`, `\p{Bidi_Control}`): count it as left out.
2. Rewrite `source` when it is one bare word and `metadata.pluginRoot` counts.
3. `entryFault(entry)`, then the parser for `dependencies` that exists today, then `userConfig` through `domain/user-config.ts`, then `URL.canParse(homepage)`.
4. A fault gives `{ name, source: { source: "unsupported" }, [ENTRY_FAULT]: fault }`. Otherwise the entry itself.

Then check the top level, then the repeated names over all listed entries, refused ones included.

Why a symbol key: JSON text cannot hold one, so no author can write a real entry that reads as refused, and today's comment on `normalizeDependencyEntries` asks for exactly that. It survives a spread copy. It is not in `comparisonJson`. The stub's `source` object keeps the two pins of `test/architecture/partial-vocabulary-guard.test.ts:150-156` and of `info.ts` (`isUnsupportedEntrySource`).

In the resolver, `malformedDependenciesReason` becomes `entryDefect`: `entryFaultOf(entry)` first. The verdict is `unavailable(name, ["malformed marketplace entry: strict: must be boolean"], { refusal: <the same> })`. `refusal` is what `info` prints as its first note.

Both classifiers get one arm for the prefixes `malformed marketplace entry: ` and `malformed plugin.json: `, as constants beside `USER_CONFIG_MALFORMED_NOTE`, and before every `includes(…)` arm, because the notes hold author text (`"source"`, `lspServers`):
`shared/probe-classifiers.ts::classifyResolverNote` (~240) and `orchestrators/plugin/install.messaging.ts::classifyResolverReason` (~610). In `info.ts` the block for `isUnsupportedEntrySource` (~1633) answers `unsupported source`; with a fault it must answer `invalid manifest` and carry the note.

The cause: give `PluginUnavailableMessage` an optional `cause`, as the failed row has, and let `install` and `update` fill it from `refusal`. Then the row reads:

```text
● tools [user]
  ⊘ alpha (unavailable) {invalid manifest}
    cause: malformed marketplace entry: strict: must be boolean
```

`list` and `search` show the reason only, as for every other unavailable plugin. The strict conflict (D-RG2-03) uses `refusal` too, so its install row gains the line as well.

The word of the fault: TypeBox says `must be boolean`; with the path in front that reads well. For a union TypeBox gives one error for each branch, so take the first error and, for a field whose shape is a union, print `<field>: Invalid input` as Claude Code does. Never print the author's value.

### Display values

```ts
// domain/plugin-display.ts
export interface PluginDisplay {
  readonly displayName?: string; readonly description?: string; readonly license?: string;
  readonly homepage?: string; readonly repository?: string; readonly category?: string;
  readonly author?: { readonly name: string; readonly email?: string; readonly url?: string };
  readonly keywords?: readonly string[]; readonly tags?: readonly string[];
}
export function pluginDisplay(
  entry: Readonly<Record<string, unknown>> | undefined,
  manifest: Readonly<Record<string, unknown>> | undefined,
): PluginDisplay
```

Entry first, field by field; a wrong type at either place counts as absent; an empty text or list counts as absent, so the other place decides (unverified upstream for the empty text). `category` and `tags` from the entry only. The function returns raw text. Its callers put it through `displayText`/`displayLink`.

Callers: the resolver (stores `manifestDisplay: {displayName?, description?}` beside `metadata`, on the unavailable arm too once `plugin.json` was read), `candidate-facts.ts` (keeps what the entry lacks), `list-candidate-row.ts` and `list-installed-row.ts` (entry plus fact), `list-flow.ts::rowCandidatesOf` (the same, for `search`), `info.ts`, and the loader of the browser's action screen. `resolveDescription` (ANAME-06) stays apart and says why.

```ts
// shared/display-text.ts
export function displayText(text: string, limit?: number): string
export function displayLink(text: string): string | undefined
```

`displayText`: `stripVTControlCharacters`, then each of `\p{Cc}`, `\p{Zl}`, `\p{Zp}`, `\p{Bidi_Control}` becomes a space, then runs of white space become one, then trim, then an optional cut that never splits a surrogate pair. It keeps U+200D and U+200C, which emoji and Persian need. `compactOutput` does not fit: it joins lines with `"; "` and drops all of `\p{Cf}`.

Clean at the point where a row or message is built, not in the renderer: the JSON output must be clean too, and the ranking of `search` keeps the raw text. Clean the version there as well: it is author text on every row.

### Settings

```ts
// domain/plugin-settings.ts
export interface HonoredSettings {
  readonly agent?: string;
  readonly subagentStatusLine?: { readonly type: "command"; readonly command: string };
}
export function honoredSettings(value: unknown): HonoredSettings | undefined   // undefined: no key
export async function readPluginSettings(
  boundary: ManifestBoundary, manifest: Readonly<Record<string, unknown>> | null,
  readText: (path: string) => Promise<string>,
): Promise<HonoredSettings | undefined>
```

`readPluginSettings` locates `settings.json` with `locateManifestCandidate`, so a link that leaves the plugin counts as no file. It drops a BOM as our other JSON readers do. `collectUnsupportedKinds` then asks it in place of the convention, and `declaresUnsupportedKind` no longer looks at `entry.settings`. `collectUnsupportedKinds(input, statKind)` gets the answer as a value, so it needs no new reader. Phase 16 calls the same function and takes `agent`.

An unreadable `settings.json` (EACCES): Claude Code goes on with the manifest. I suggest the same, with a debug line.

### Data flow

```text
marketplace.json ─ manifest.ts ─ entry | refused entry ─┬─ resolver ─ verdict + manifestDisplay ─ fact ─ row of list/search/browse/tool
                       │                                ├─ search: rank(entry, fact)
                       └─ leftOutEntries ─ marketplace info
plugin.json ─ resolver (as today) ─ manifestDisplay
            └ info (through locateManifestCandidate) ─ pluginDisplay, unreadFields
```

### Rejected

- **Keep the whole entry and check it in each command.** Every caller would have its own rule, which D-CPL5-08 forbids.
- **Refuse a wrong entry in the resolver only.** A typed field would still refuse the catalog in the validator.
- **A string key such as `"__fault"` on the stub.** An author could write it.
- **Store the display values in `state.json` at the install.** A new generation of the state for values that stand in the plugin's own file.
- **Put all display values into the fact.** The cache would grow with author text that one screen shows.
- **`showHiddenCharacters` for descriptions.** `\u{A}` in the middle of a sentence; Claude Code shows a space.
- **A new row kind or reason for left-out entries.** They have no name to show.
- **A wide `name` column in `browse` for both names.** pi-tui cuts at 30 columns.

### A split into plans

1. Fixtures only (the script), on today's code. 2. The reader, the two classifiers, `info`'s block, `submodule-selection.ts`. 3. `display-text.ts` and the cleaning of today's rows (a fix by itself). 4. `plugin-display.ts`, resolver, fact format 10, `list`, `search`. 5. `info`, with the containment, the display lines, and the unread fields. 6. `browse`. 7. `marketplace info`. 8. Settings. 9. Ledger, `docs/output-catalog.md`, `docs/json-output.md`, `README.md`. Plans 2 and 3 share no file.

## What pins today's behavior

**Broken by the prototype after the fixture change.** I ran 146 unit test files: 11,961 tests pass, 166 fail. The failures, sorted:

| Cause | Failures | Where |
|---|---|---|
| This container (real ssh, the home folder); I checked that `workflow-claims` fails in the same way at HEAD | 33 | `workflow-claims` 20, `bootstrap` 5, `marketplace/shared` 2, `install-flow-ledger` 2, `register`, `update-preflight`, `apply`, `git.test.ts` |
| One helper that writes a nameless `plugin.json` or an ownerless catalog; one line each fixes them (I tried it) | 80 | `reconcile/convergence.test.ts:91` (62), `reconcile/pending.test.ts:1160` (12), `install-flow-cascade-context.test.ts:94` (6) |
| `test/domain/manifest.test.ts`, not changed by the script | 31 | all "accepts" and "rejects" rows |
| Real changes of behavior, or a nameless `plugin.json` written for the purpose | about 22 | next list |

The real ones:

- `test/orchestrators/plugin/info.test.ts`: `{unsupported source}` becomes `{invalid manifest}` in tests 150, 257, 258, 260, 282, 283 ("INFO-05: … lenient hooks read …", "D-01-07: an unparseable first candidate …", "a non-object own manifest …"). Tests 286, 287, 288, 290, 291 ("a manifest stat failure …", "info contains a directory instead of plugin.json …") write `plugin.json` with no name. Test 56 ("D-PG4-01: … that lists no string …") gives `skills` a wrong type.
- `test/domain/plugin-resolver.test.ts`: "strict resolution rejects invalid dependencies in the selected manifest", "strict resolution reports the isolated marketplace-entry dependencies defect …", "resolveStrict falls through a non-directory wrapper to the bare manifest", MANF-01, MANF-02.
- `test/architecture/manifest-read-agreement.test.ts`: "all five readers stop at malformed JSON …".
- `test/orchestrators/plugin/update-flow.test.ts` and `update-swap.test.ts`: "manifest-load-fail: manifest with invalid entry name type -> notifyError on direct path". An entry with a wrong name is now left out, and the update says that the plugin is not in the catalog.
- `test/orchestrators/marketplace/update.test.ts`: "an invalid schema keeps durable update state until a repaired retry succeeds".
- `test/orchestrators/marketplace/add.test.ts`: "keeps a committed path add successful when post-commit mirror seeding cannot reread its manifest".

**With the text rules of a path too:** about 60 more in `info.test.ts` (its catalogs write `"skills": "skills"` with no `./`; one helper and a rename fix most), 6 more in `plugin-resolver.test.ts` (COMP-01, MM-5, D-CF1-06 use `custom/skills`), 3 in `update-swap.test.ts`, 2 in `enable-disable.test.ts` (T-55-02-02, an absolute hooks path), 1 each in `install-outcome.test.ts` and `list-flow.test.ts`.

**Scenarios** that I ran with the prototype:

| File | Without the path rules | With them |
|---|---|---|
| `features/plugin/search.feature` (52) | 1 fails: line 279 | same |
| `features/slash-command/manifest-forms.feature` (28) | 1 fails: line 147 | same |
| `features/skill/root-source-entries.feature` (19) | 0 | 6 fail: lines 297, 298, 302, 322, 345, 367 |
| `features/hook/sources.feature` (45) | 0 | 1 fails: line 405 |
| `features/plugin/info.feature` (18) | not run alone | 0 |

`features/plugin/enable.feature:202` holds an absolute hooks path and breaks with the path rules (read, not run). I ran no other feature file.

**Settings:** `test/domain/plugin-resolver.test.ts:123` (`contents: "{}"` counts as the kind), `test/domain/unsupported-components.test.ts:129,150,167,183,211`. No scenario.

**The cache:** `test/shared/completion-cache.test.ts:163` (`schemaVersion: 9`) and `:718` (the list of old formats gains 9). `test/orchestrators/plugin/search.test.ts:1484` (SPD-01).

**Architecture tests:** `partial-vocabulary-guard.test.ts:145-156` (the stub's literal), `cross-surface-reason-parity.test.ts`, `marketplace-info-fields.test.ts`, `manifest-read-agreement.test.ts`, and the catalog comparison under `catalog-uat/`.

**Documents:** `docs/output-catalog.md` 630 and 870 (search and the cache), 3368-3470 (`marketplace info`), 3600-3742 (the notes of `info`); `docs/json-output.md` tables near lines 411, 736, 782, 829; `docs/prd/pi-claude-marketplace-prd.md:92,1076` (settings); `README.md` near 471; the SPD-01 and D-PS-13 passages of `.planning/codebase/ARCHITECTURE.md`; the comment of `CATALOG_DISPLAY_NAME_FIELD` in `E/domain/components/plugin.ts`, which says that only the entry's name counts.

## Scenarios

Steps that exist: `the marketplace {string} publishes this manifest:`, `the marketplace {string} offers these plugins:`, `the published plugin {string} of the marketplace {string} has the file {string} with this text:`, `… has no plugin.json`, `… links its manifest to a file outside the marketplace`, `the user runs {string} [in pi's terminal]`, `pi's terminal shows this result of the command:`, `the result has these fields:`, `the result lists these plugins:`, `the plugin picker shows the screen {string} with these rows:`, `the marketplace info result has these fields:`.

Test support that must grow: `INFO_FIELDS` in `features/lib/marketplace-info-fields.ts:27` (`version`, `owner name`, `owner email`, `owner url`, `left out entries`), the field names of a `plugin-info` result (display name, author, …), the column `display name` for list rows, and one new step for the text above the actions of the picker (`features/lib/plugin-picker.ts` reads only the title and the rows).

| # | File | Title | Proves |
|---|---|---|---|
| S1 | `plugin/info.feature` | Info shows the display name, author, links, license, keywords, category, and tags of a plugin | PMNF-01; every line, in the terminal |
| S2 | `plugin/info.feature` | The entry's display fields win over plugin.json one by one, before and after the install | entry has some fields, `plugin.json` has all |
| S3 | `plugin/list.feature` | List shows the display name and the description of plugin.json when the entry has none | fallback, and the main row keeps the name |
| S4 | `plugin/search.feature` | A term that stands only in the plugin.json description matches | the four fields read by the same rule |
| S5 | `plugin/info.feature` | A display field of a wrong type in plugin.json is not shown, and the plugin stays available | wrong type counts as absent |
| S6 | `plugin/browse.feature` | The plugin picker shows the display name, and its action screen the install key, author, description, and links | D-CPL5-05 |
| S7 | `plugin/list.feature` (outline over about 8 faults) | An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install | D-CPL5-08; includes `strict: "yes"` |
| S8 | `marketplace/info.feature` | Marketplace info says how many entries were left out | entries with no name, a space, no object |
| S9 | `marketplace/info.feature` | Info shows the description, version, and owner of the catalog | PMNF-04 |
| S10 | `marketplace/info.feature` | Info takes the description and version from metadata when the top level has none | fallback |
| S11 | `marketplace/add.feature` (rows of the outline at line 569) | Adding a marketplace with a malformed or schema-invalid manifest … | no `owner`, empty owner name, `metadata` a list |
| S12 | `plugin/install.feature` | A source of one bare word installs from the folder that pluginRoot names | with `plugins`, `./plugins`, `./plugins/` |
| S13 | `plugin/list.feature` | A pluginRoot that leaves the marketplace counts as absent | `../out`, `/abs` |
| S14 | `plugin/partial-install.feature` | A plugin with a settings.json that holds no honored key installs without --partial | PMNF-05 |
| S15 | `plugin/partial-install.feature` | A plugin whose settings name an agent still needs --partial | both places; the file wins |
| S16 | `plugin/info.feature` | Info names the plugin.json fields that have no effect | with 12 fields: 10 names and `and 2 more` |
| S17 | `plugin/list.feature` | Pi's terminal shows author text with escape sequences and line breaks as one plain line | cleaning; also a `javascript:` homepage in `info` |
| S18 | `plugin/info.feature` | Info shows nothing of a plugin.json that links outside the plugin | containment; the step for the link exists |
| S19 | `plugin/pending.feature` | An installed plugin whose entry turns invalid keeps running and is no pending change | the prototype shows it |

Scenarios to change: `plugin/search.feature:279` ("An entry whose display name is not text still matches by its name, and its catalog still loads (SMF-01)"): the row becomes `(unavailable) {invalid manifest}`. All success rows of `marketplace/info.feature` get the owner. With the text rules of a path: `skill/root-source-entries.feature:268-330` and `:348` (`../outside` becomes `./../outside`), and `:374` (`../project/skills/b` becomes `./../project/skills/b`). `slash-command/manifest-forms.feature:154` (`"skills": 42` in the entry, used there to make a plugin unavailable while its commands stay listed) needs another cause, because a refused entry lists no component. The path rules also touch `hook/sources.feature:405` and `plugin/enable.feature:202`.

## Pitfalls

1. **The fixture change must land first, alone.** With a required owner every inline catalog without one fails (328 places in 109 files), and each real regression hides among them.
2. **Substring arms in the classifiers.** `malformed marketplace entry: source: …` holds the word `source`. An arm placed after `includes("source")` gives `{unsupported source}`, and one placed after the `Unexpected token` arm gives `{unparseable}` for a broken `plugin.json`. `test/architecture/cross-surface-reason-parity.test.ts` compares the two classifiers; give it both notes.
3. **`{unparseable}` changes to `{invalid manifest}`** for a `plugin.json` that is no JSON, when both prefixes map to one token. `info.test.ts:1676` pins `{unparseable}` today. If the plan keeps `{unparseable}` for a syntax error, the arm must check for it first.
4. **A stub must pass `PLUGIN_ENTRY_VALIDATOR`** (`convergence.ts:480`), or an installed plugin with a refused entry looks undeclared.
5. **`null`.** Claude Code refuses `"description": null`. `Type.Optional` refuses it too, but `??` in a merge function treats it as absent. Keep the two apart.
6. **`hooks` differ.** An entry with `{"hooks": {…}}` around its events, or with an unknown event name, is refused. In `plugin.json` both are accepted. Do not share one shape. The code that a hooks name table needs is `domain/components/hooks/claude-hook-events.ts`.
7. **A top-level `strict` of any type is accepted upstream**, and our schema refuses it today. Remove the check.
8. **`submodule-selection.ts` reads the raw text.** It needs the `pluginRoot` rewrite too, or a marketplace with bare words loses its submodules.
9. **The status cache compares positions.** Left-out entries shift positions, but only together with a changed catalog file, which changes the stamp. A changed *reader* does not change the stamp: the new format number is what drops old facts.
10. **`truncateDescription` cuts by UTF-16 units** and can leave half an emoji. A joined display name makes that more likely. Cut by code point.
11. **Two plugins with one display name** in one list. Never use it as a key, in the picker or in the JSON.
12. **The picker loads the action screen in the background.** Esc and a second choice must drop a late answer (`loadEpoch`).
13. **`test/architecture/partial-vocabulary-guard.test.ts:150` masks the literal `source: { source: "unsupported" }`** in `manifest.ts` by exact text, once. Write it exactly so and only once.
14. **Fallow and complexity.** Fifteen `if` lines in one function break the limit of 15. A table of `[field, reader]` pairs does not.
15. **`docs/output-catalog.md` is compared with fixtures** under `test/architecture/catalog-uat/`. Each new line needs a catalog state and a fixture.

## Threats

| Input of the author | Reaches | Guard |
|---|---|---|
| `metadata.pluginRoot` | a path under the marketplace | refuse empty, absolute, `..`, and a backslash; then the resolver's containment check of a `./` source runs as before (NFR-10). Test the bare word too: only one path segment, no `:` |
| a bare source with no `pluginRoot` | could be read as GitHub `owner/repo` | `parseEntrySource` refuses it (D-CPL4-08). Rewrite only to `./…` |
| entry name `..`, `a/b`, `__proto__` | file names, keys of records | listed only; `assertSafeName` and `isReservedRecordKey` exist, keep both before any path is built |
| names and texts with ESC, OSC 8, BEL, line breaks, bidi characters | terminal and JSON | **missing today for description, version, and names of rows**; `displayText` closes it. A line break in a description can fake a row of `list` |
| `homepage`, `repository`, author URL, owner URL | a clickable text in the terminal | `displayLink`: `http(s)` only, no user part, `href`. Nothing opens it (Pi has no call), and no request goes out |
| credentials in a URL | terminal, logs | `displayLink` drops a URL with a user part; redaction exists in `shared/redact-credentials.ts` for messages of errors, not for this path |
| `plugin.json` as a link to a file outside | texts on the screen of `info` | **missing in `info.ts`**; use `locateManifestCandidate` |
| `settings.json` as a link, a FIFO, or a huge file | read by the new reader | `locateManifestCandidate` and the regular-file check; a size limit exists nowhere for manifests |
| thousands of keys, texts of megabytes | output, cache file | 10 names of 40 characters; cut at 66 columns in rows; facts with long texts are not kept. `info` prints a description in full, as Claude Code does. I suggest a bound of 4,096 characters there |
| a wrong value of an entry | the error text | print the field and the rule, never the value |
| 10,000 bad entries | the debug log | one line for each catalog with the count, not one for each entry |

## Open questions

1. **Text rules of a path** (1d): follow Claude Code in full, as I recommend, or only the JSON types? It changes D-PG4-01 and three scenarios.
2. **`{unparseable}` or `{invalid manifest}`** for a `plugin.json` with a syntax error (pitfall 3)? D-CPL5-08 speaks of wrong fields only. The smallest change keeps `{unparseable}` in `install` and `info`, but `list` shows `{unsupported source}` for it today, which is wrong either way.
3. **`info` of a dropped plugin**: read the `plugin.json` of the installed copy (my recommendation), or keep "no description" as today? Claude Code's screen for this case was not observed.
4. **`binaries` under D-CPL-07**: that decision accepted the state for the 119 rows of a list. PROJECT.md needs a row for D-CPL5-11, or the maintainer's word that D-CPL-07 also covers this one. The gate passes in both cases.
5. **The LLM tool for the plugin list**: its text line shows no display name. The context does not name the tool. The `details` get the field through the shared rows. I suggest no change of the text.
6. **The `owner` line** makes each `marketplace info` output one line longer. The context asks for it.
