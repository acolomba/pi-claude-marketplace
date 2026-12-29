# Dependency resolution

A plugin can declare the other plugins it needs. When you install that plugin, this extension installs the declared plugins with it. This document states what a plugin can declare, how several declarations for one dependency combine, and every way a dependency can fail (RESV-01 through RESV-06).

Two terms carry the whole document. A dependency is another plugin that a plugin needs. A version constraint is a rule that says which versions of a dependency are acceptable.

## What a plugin declares

A plugin declares its dependencies in a `dependencies` array. That array can sit in the plugin's entry in a marketplace's `marketplace.json` file, or in the plugin's own `plugin.json` file. Each element of the array takes one of two shapes.

The string shape names the dependency. It can also name a marketplace and a caret range.

| Element                    | Dependency  | Marketplace            | Version constraint |
| -------------------------- | ----------- | ---------------------- | ------------------ |
| `"formatter"`              | `formatter` | the declaring plugin's | none               |
| `"formatter@tools"`        | `formatter` | `tools`                | none               |
| `"formatter@^1.2.0"`       | `formatter` | the declaring plugin's | `^1.2.0`           |
| `"formatter@tools@^1.2.0"` | `formatter` | `tools`                | `^1.2.0`           |

The string shape carries a caret range only, because `@^` is the marker that separates the range from the address. To declare any other form, use the object shape.

```json
{
  "dependencies": [
    { "name": "formatter", "marketplace": "tools", "version": ">=1.2.0 <2.0.0" },
    { "name": "linter" }
  ]
}
```

The object shape accepts four keys. Only `name` is required. `marketplace`, `version` and `sha` are optional. The `sha` field holds a git object name. The constraint rules below describe the `version` field.

This extension resolves a dependency by version range only. It does not pin a dependency to a commit. Claude Code accepts a `sha` field on a dependency element and pins the dependency to that commit. This extension refuses the field instead, and the install fails with `{invalid manifest}` (D-03-36). It is not ignored. If the extension ignored it, the dependency would install at whatever commit its marketplace names while the plugin author believed it was pinned.

Every field must match a character rule.

| Field                 | Rule                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `name`, `marketplace` | 1 to 256 characters. The first character is a letter or a digit. The rest are letters, digits, hyphens, periods or underscores.         |
| `version`             | 1 to 64 characters, taken from `A-Z`, `a-z`, `0-9`, and the characters `.`, `-`, `+`, `*`, `~`, `^`, `<`, `>`, `=`, `\|` and the space. |
| `sha`                 | 7 to 40 hexadecimal characters.                                                                                                         |

If one element breaks any of these rules, this extension refuses the whole `dependencies` declaration. It does not install part of the array and drop the rest. A constraint that disappears quietly is worse than a declaration that is refused, because the install would then pin a version nobody asked for.

## Which marketplace a dependency comes from

If an element names a marketplace, the dependency resolves from that marketplace. If an element names no marketplace, the dependency resolves from the marketplace of the plugin that declared it.

For a direct install, the marketplace of the plugin you named is the policy root. Its `allowCrossMarketplaceDependenciesOn` list in `marketplace.json` must name each foreign marketplace needed by a new dependency, including one reached through another dependency. An intermediary marketplace cannot widen the root's permission with its own list. A dependency from the root marketplace needs no entry. An absent field and `[]` both grant no foreign permission. Adding a marketplace makes it available but does not grant this permission. Names are case-sensitive and are neither trimmed nor normalized.

A dependency already recorded and enabled in the target scope is exempt from this permission check, even if its marketplace has since been removed. Its version constraint is still checked. A disabled record is not exempt, as in Claude Code: the install would enable it again, so its marketplace needs the policy root's permission like a new dependency does. A direct install that may enable it reads through it and applies the root policy to any new dependencies it declares. To resolve a refusal, install the dependency by name first, or add its marketplace to `allowCrossMarketplaceDependenciesOn` in the policy root's `marketplace.json`.

A present `allowCrossMarketplaceDependenciesOn` field must be an array of strings. A scalar or an array with a non-string entry invalidates the marketplace manifest. The validation error names the field. The extension does not coerce or discard entries.

`/claude:plugin marketplace info <name>` shows `allowed_marketplaces:` followed by the list as a JSON array, in source order, when the list is nonempty. It omits that line when the field is absent or `[]`. The info command and install cascade read the same parsed list.

## What a version constraint can say

A version constraint follows the semantic versioning range syntax. This extension evaluates these forms.

| Form            | Example              | Meaning                                         |
| --------------- | -------------------- | ----------------------------------------------- |
| Caret           | `^1.2.0`             | 1.2.0 or later, below 2.0.0                     |
| Tilde           | `~1.2.0`             | 1.2.0 or later, below 1.3.0                     |
| Comparison      | `>=1.2.0`            | 1.2.0 or later                                  |
| Two comparisons | `>=1.2.0 <2.0.0`     | both rules apply at once                        |
| Union           | `1.2.0 \|\| >=2.0.0` | either rule is enough                           |
| X-range         | `1.x`, `1.2.x`       | any version whose named parts match             |
| Wildcard        | `*`                  | any version, which is the same as no constraint |

Matching follows the standard semantic versioning rules, including prerelease precedence. So `1.0.0-beta.1` comes before `1.0.0`. A range that names no prerelease does not match a prerelease version: `^1.0.0` accepts `1.4.2` and rejects `1.4.2-rc.1`.

See [How a constrained dependency is resolved](#how-a-constrained-dependency-is-resolved) for what a constraint is evaluated against, which differs by source kind.

## How several declarations combine

Two plugins can both depend on a third one and ask for different versions. This extension then intersects the constraints. The effective constraint accepts only the versions that every declaration accepts.

Only declarations from this install's own dependency graph count. That graph is the plugin you named plus everything it depends on, directly or through another dependency. A constraint declared by an unrelated plugin you installed weeks earlier never affects a new install.

Two size limits bound the combination. Both are this project's own values, not values read from Claude Code.

| Limit                       | Value |
| --------------------------- | ----- |
| Total declared characters   | 4096  |
| Alternative ranges produced | 1024  |

If an input passes either limit, this extension refuses it as too complex. It measures the cost before it does the work, so a very large input fails fast instead of running for a long time.

## How a constrained dependency is resolved

A wildcard alone requires no tag search. If the plugin needs another Claude Code release, Pi can still look for an earlier tag.

If the effective constraint is anything else, this extension reads a tag list and pins the install to a tag that satisfies the constraint. This read happens even when a usable copy of the dependency is already in the cache, because the constraint can ask for a different tag than the cached one.

A dependency whose marketplace entry names a git-backed source (`url`, a git repository plus a subdirectory, or `owner/repo`) has a source repository of its own, and this extension reads that repository's tag list over the network. This applies to ordinary constraints (D-03-03) and to the search for a release that supports Claude Code (D-CPL5-06).

A dependency whose marketplace entry is a relative path has no source repository of its own. Most marketplaces declare their plugins this way, for example `"source": "./plugins/formatter"`, so this is the common case and not a corner case. This extension instead reads the tag list of the marketplace repository itself, from the local clone already on disk for an ordinary constraint. To find a release that supports Claude Code, Pi can list tags on the remote marketplace instead.

The tag must be named `<plugin-name>--v<version>`, for example `formatter--v1.2.0`.

A dependency pinned this way records its version as Claude Code does (GV-01). A dependency that declares a version records it with `-` and the first 12 hexadecimal characters of the tag's commit, for example `1.2.0-a1b2c3d4e5f6`. A dependency that declares none records the commit itself, as any git plugin does. A relative-path dependency counts as a subdirectory of the marketplace repository there, so it gets the path hash too. Beside that version, the record keeps the version the tag names, `1.2.0`, as Claude Code keeps it in `resolvedVersion`. A later install, update or load checks a constraint against that tag version, not against the recorded version: `1.2.0-a1b2c3d4e5f6` is a prerelease of `1.2.0`, which a range such as `^1.2.0` does not admit, and a commit has no version at all. A record that holds the tag's version without the commit is not that tag's revision, so the next update that a range holds at the tag records the commit (GV-01).

`list` and tab completion compare the recorded version with the version the marketplace offers. This is the comparison Claude Code's `update` makes. Claude Code's own `list` shows no upgrade state for any source, and this extension keeps that state on `list`, git sources included (D-PL3-07, PL-5). So `1.2.0-a1b2c3d4e5f6` shows as upgradable when the marketplace offers `1.2.0`. An `update` keeps the tag while a constraint still picks it, and `apply` reads no tags (D-23), so the row can stay upgradable.

A dependency from Claude Code's plugin directory, the `anthropic-plugin-directory` marketplace, is the exception (GV-01). Claude Code never pins one of its plugins to a release tag, so this extension reads no tag list for it. It installs the copy the marketplace lists, at the commit the entry pins or at the repository's current commit. When that copy's `plugin.json` declares no version, or a version outside the constraint, the install fails with `{version conflict}` and changes nothing. The `cause:` line is Claude Code's own: `"formatter" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0 required by "helper".` It names every plugin of the install whose declaration carries a constraint, nearest the plugin you named first, separated by commas. An installed plugin outside the install is not named (D-PL3-13). The plugin name, the listed version, the ranges, and each name are cut to 120 characters with `…`, as Claude Code cuts them (D-PL3-09). When `apply` installs a missing dependency this way, it names the installed plugins that declare it with a constraint. A constraint reads a pinned directory plugin by its declared version, `1.0.0`, and not by the recorded `1.0.0-a1b2c3d4e5f6`.

This name comes from Anthropic's own plugin-release tooling. Git does not define it, and most repositories outside Anthropic do not use it. Such a repository reports no matching tag. Today that is the expected answer for most third-party sources. It is not a defect in the repository or in this extension.

### When no tag satisfies the constraint

This fallback applies only to a path-source dependency. A git-backed dependency with no satisfying tag still fails the install with `{no matching version}` (see [Why a dependency can fail](#why-a-dependency-can-fail)); a path source falls back instead, because its tags live in the marketplace clone you already have on disk, not in a separate repository that might simply be unreachable or untagged.

The highest tag that satisfies the constraint is selected, and the plugin's files come from the marketplace repository at that tag, not from the marketplace's current checkout. When no tag satisfies -- including when the marketplace clone carries no tags at all, or none named for that plugin, or when the marketplace clone's tag list cannot be read at all (for example the marketplace is not a git checkout) -- the install goes ahead anyway, with the marketplace's current copy. The dependency's row reads `{dependency current copy}`, and the install succeeds.

Claude Code reports this same fallback as a warning. This extension reports it as a plain note instead, because nothing has gone wrong at install time; the [load-time check](#the-load-time-check) is what decides whether anything is actually wrong. `/claude:plugin apply` runs that check every time afterward. It disables the dependent if the fallback copy really is out of range, and it lifts the disable again once the copy is in range (D-07-03). `pending` lists that disable or that lift before `apply` makes it.

The already-installed check does not depend on any of this. It reads the version already in the record and never asks a repository for anything, so a path-source dependency you installed earlier can satisfy a constraint that the same plugin, not yet installed, cannot. The two answers come from two different questions: what is on disk now, and what could be fetched.

## What happens to a dependency you already installed

This extension does not install a dependency again when the target scope already has it. It still checks the recorded version against the effective constraint. When the recorded version does not satisfy the constraint, the install moves the dependency into the constraint first, then installs the plugin you named (UPD-DEP-D1). The move is an update of the dependency, made the way `update` makes one. It takes the highest version the constraint allows: the highest release tag inside it, else the version the marketplace offers now. The plugins already installed that declare the dependency still hold it, as they hold any update, so the move never takes it outside their ranges. The dependency's row says `(updated)` with both versions. A disabled dependency moves too, and then the install turns it back on, as described below; its row is the `{already installed, dependency enabled}` row, at the new version.

Before anything changes, the install plans the whole operation as one graph: the plugin you named, every dependency it would install, and every installed dependency that may move. It first checks that the plugin you named can be installed, including `--partial` consent and name conflicts. Then it chooses a version for each plugin in the graph. An installed dependency keeps its version when every range in the graph allows it. Otherwise it gets the highest version that every range allows: the range of the plugin you named, the ranges of every other dependency in the graph, and the ranges of the other installed plugins that declare it. A dependency the install adds gets the highest version all its ranges allow, in the same way. A moved dependency's new version can declare other dependencies and other ranges, so the install reads the graph again from the versions it chose and chooses again, until no choice changes. A version chosen for a moved dependency is only a first pick. When a conflict comes from what that version declares, such as a range that contradicts another plugin's range, or a range no version of another dependency satisfies, the install rules that version out and takes the next highest version the ranges allow, then reads the graph again. A chain of moves of any length settles this way. It then checks that each dependency it would install can be installed. If a conflict remains when the dependencies it involves have no version left, if anything else fails, or if the choices come back to a state they were in before, the install changes nothing, and the clones the check made are removed; clones that were there before, such as a mirror `fetch` warmed, stay. If a move cannot be made, the dependency's row says `{already installed, version conflict}`, and its `cause:` line says why: the version it would reach falls outside the range, or the declared ranges admit no version in common, with the plugins that declare them. When the plugin you named declares that dependency itself, the `cause:` line ends with `To look for a version in range, run /claude:plugin update <dependency>.`, the next step Claude Code names, for every source kind (D-PL3-11). Two moved dependencies that each need the other read as a `{dependency cycle}`. Any other failure shows the failing plugin's own row.

Then the install carries out exactly that plan, dependencies first. Each move is a complete update that lands exactly the version the plan chose; if the source now offers another version, the move fails. A dependency the install adds, or a disabled dependency it turns back on, lands just before the first move that needs it, or else together with the plugin you named. A disabled dependency that moves keeps its disabled record through its move, and is turned back on once, at the new version. Nothing is planned again while the install runs. If a step fails while it runs, the install fails, and the rows list every change that already landed. A disabled dependency whose move landed before it was turned back on is one of those changes: its row reads `(updated) {already disabled}` with both versions. An installed dependency that a moved dependency's new version needs, and that is already in range, gets the `{already installed}` row as a dependency of the plugin you named does. Those changes stay. One check runs only then: a move whose new agent file would replace a file in the scope's `agents/` directory that this extension did not write fails at that move. Afterwards the clones no plugin uses any more are removed, including the old revision of a moved git dependency, while clones that were unused before the install stay.

The plugin you named is the policy root of the whole graph: its marketplace's `allowCrossMarketplaceDependenciesOn` decides which other marketplaces any dependency in the graph may come from, a moved dependency's new dependencies included.

An install does not refresh a git source it has already cloned, so it moves a git dependency only to a release tag that satisfies the range, or to a revision already in the cache. Run `update` on the dependency first to fetch a newer revision.

Claude Code differs here. Its install fails when the range of the plugin you name rejects a dependency that is already installed, and it tells you to update the dependency. It moves an installed dependency only when another installed plugin's recorded range rejects it.

A disabled plugin still counts as installed. Its record and its reserved names stay, but its files are off disk. So this extension does not install it again; it turns it back on through that same record. Its files return to disk, and the dependency's row says `{already installed, dependency enabled}`. The re-enable is transitive: a disabled dependency's own disabled dependencies come back the same way, and a dependency it declares that was never installed is installed as an ordinary cascade member. Every one of them answers to the same rules as a dependency the plugin you named declares directly: a recorded version is checked against the effective constraint, and two declarations of one dependency are intersected, wherever in the graph they sit. A declaration under a dependency that is already enabled is not walked. A dependency that is disabled and declares something this extension cannot resolve -- a plugin its marketplace does not list, a marketplace this scope has not added, or part of a cycle -- fails the install with that dependency's own reason, even though the plugin you named never declared it. This never ADDS a config entry for the dependency -- no config gains a key for it (D-04-02). Where the target scope already declares the dependency with `enabled: false` -- what disabling it directly writes -- a standalone install overwrites that entry to `true` too, so a later `/claude:plugin apply` does not plan the dependency's disable back; a dependency the configuration does not mention at all stays untouched, and only the installation record moves for it. An `update`, `update <marketplace>`, a bare `update`, and the `autoupdate` cascade patch the entry as a standalone install does, because each one runs as your own command. A reconcile-driven install or an `import` re-enables the record the same way but never patches the config entry, so a still-`false` entry there survives until the next standalone `enable` or `install`.

Some plugins carry no real semantic version. This extension then records a content hash (`hash-` and 12 hexadecimal characters) or, as Claude Code does, the first 12 hexadecimal characters of a git commit (with a `-` and 8 more for a `git-subdir` source). Such a value goes through the same normalization as any other recorded version, with no special case. A hexadecimal string can yield a misleading version number this way. This behavior matches Claude Code and is a deliberate choice (D-03-04).

## Where a dependency lands

A dependency installs into the same scope as the plugin that asked for it. `/claude:plugin install formatter --scope project` puts every plugin `formatter` needs into the project scope. It never writes into the user scope.

The base and local configs name the plugins you asked for and the optional plugins you removed. When Pi installs a dependency, the installation record tells `apply` to keep it. If an install or update needs a plugin you removed, Pi installs it again and changes its existing `enabled: false` to `true`.

The dependency's marketplace follows a different rule. A dependency can come from a marketplace you added at user scope while the plugin that needs it installs at project scope. The install then adds that marketplace to the project scope, as `marketplace add --scope project` would. The project gets its own record of the marketplace and, for a git source, its own clone. A standalone install also declares the marketplace in the layer it writes, unless that layer already declares it, because each layer declares the marketplace of every plugin it declares (LAYER-06). An install that `/claude:plugin apply` runs adds the marketplace but writes no config. `apply` keeps that marketplace record while a dependency is recorded under it. `apply` still removes any other plugin under it that the configuration does not name, as under any other marketplace.

## Installing a dependency by name

When you install a plugin by name, Pi writes `enabled: true` in each config file that turns it off. With `--local`, Pi writes only the local file. Its `true` overrides a `false` in the base file.

A plugin you install by name is recorded as one you asked for, even if another plugin also needs it. A later install of a plugin that needs it does not change that record. The move only goes the other way: when you install a dependency by name later, its record changes to say that you asked for it, and the row reads `{already installed, dependency promoted}`. This is a promotion. It changes nothing else about the record, and it writes the plugin's key into the target layer, as a fresh install by name does. If the dependency was disabled, the same command enables it, because a plugin you ask for by name is enabled. `reinstall` and `update` never promote: they replace files and versions and leave the record's origin as it is, and an update's version choice is bounded by what depends on the plugin.

`install` takes no version, so a promotion never changes the dependency's version. To move a dependency to another version, run `update` or `reinstall`, within the ranges its dependents allow. A reinstall deletes the plugin's data unless you add `--keep-data`.

A dependency that was installed partially, with some of its component kinds unsupported, needs `--partial` again. This is the same consent every partial install needs. Without the flag the command refuses with `{already installed}`. With it the record changes only its provenance and keeps its partial shape. On a fully supported dependency `--partial` changes nothing.

## Optional dependencies

A plugin can list other plugins in `optionalDependencies` in its own `plugin.json`. The same field in a marketplace entry has no effect. Pi ignores invalid items and keeps the first listing for each plugin. If both lists name it, it is required.

After the plugin installs, Pi tries each missing optional dependency separately. This also happens during `import`, `apply` and the rebuild after `reset`, including when Pi installs a missing dependency. Pi follows the new plugins' lists too and tries each key once. Each install uses the same marketplace permissions, version checks and search for a compatible release as a required dependency.

- An installed plugin stays as it is, even if it is off or outside the listed range. It gets no extra row. A plugin the same command installs by name gets its own row.
- If the config or the Claude Code settings you import turn a plugin off, its parent's row tells you how to get it back. Install it by name. A reset rebuilds plugins that the config turns off and leaves them off.
- A plugin with `defaultEnabled: false` installs turned off. If one of its required dependencies is already off, Pi skips the optional plugin.
- If Pi cannot install a plugin, the skipped row tells you why. This includes an unreadable config file and a listing that pins a commit with `sha`. The parent stays installed. If Pi cannot undo part of the failed install, the failed row lists what remains.

An update also installs missing optional plugins, even in the background or when `apply` moves a plugin to another version. Running `/claude:plugin enable` on a plugin that is off does the same. A reinstall, an enable during `apply`, or an enable of a plugin already on installs none.

When you uninstall an optional plugin, Pi saves `enabled: false` in the target config file. Even a plugin that is off counts if it lists the plugin you removed in the same scope. A later update shows what Pi left out.

```text
● official [user]
  ● app v1.0.0 → v2.0.0 (updated)
    cause: left out: helper@official, uninstalled or turned off earlier; install it by name to get it back

/reload to pick up changes
```

Run `/claude:plugin install helper@official` to get it back. Pi cannot remember a removal before any installed plugin lists it, or when the target file cannot declare its marketplace. In the latter case, the uninstall row explains why the plugin can return. A `reset` installs a remembered plugin again but leaves it off.

You can disable or remove an optional plugin on its own. Its absence does not turn off the parent or appear in `pending`. A reload installs nothing. The optional range does not restrict later updates.

## What an update does to the dependencies of the new version

Pi tries the new version's optional dependencies after the update succeeds. A failed optional install leaves the update in place.

An update is an install of a newer version, so the new version gets its dependencies the way an install gets them (UPD-DEP-D1). Before the update replaces the plugin, it reads what the new version declares. A dependency that is not installed is installed. A disabled dependency is turned back on. An installed dependency outside the new version's range moves into it first, as described in [What happens to a dependency you already installed](#what-happens-to-a-dependency-you-already-installed). Each dependency it changes gets its own row beside the plugin's `(updated)` row. This applies to `update <plugin>`, `update <marketplace>`, a bare `update`, and the background `autoupdate` cascade.

The update reads what the new version declares from the version it actually installs. When a range picks a release tag, that is the tag's copy, not the newest copy in the marketplace.

If the new version's dependencies cannot be met, the update fails and keeps the installed version. The plan covers the whole graph before anything changes, as an install's does. The plugin's row says `{dependency failed}` with the version it kept, and the dependency's row says why, with the same reasons an install shows. A dependency its marketplace does not list reads `{not in manifest}`, and a dependency that cannot move into the range reads `{already installed, version conflict}`. So a plugin never lands enabled on a dependency it cannot use. If the update itself then fails, the dependencies it installed, enabled, or moved stay, and the failed row lists them.

A disabled plugin's update changes only its pinned version. Its dependencies are settled when you enable it.

`/claude:plugin apply` makes the same changes, and `pending` lists them. A dependency the new version needs is installed, and a dependency the marketplace moved is moved in the same run. When a plugin a config adds needs an installed dependency at a newer version, the install moves the dependency to the version the marketplace offers, and `apply` reports that move as `pending` listed it. A dependency that a config disables stays disabled, because the config says so, and the plugin that needs it is disabled instead.

Claude Code differs here. Its update checks only the ranges that other plugins declare for the plugin being updated. It does not read what the new version needs, and its loader then drops the updated plugin with "Dependency X is not installed".

Network use follows NFR-5 (D-03-03 and D-CPL5-06). Even with a wildcard, installing a missing plugin can require a tag listing from its git source or, for a relative path, the remote git marketplace. A move is an update, so it can clone a git source on a cache miss and read a constrained dependency's tags. An update's plan refreshes the mirror of a git dependency it moves, and the move then reads that mirror without fetching it again. A git-source dependency installed for the first time is cloned as any install clones on a cache miss. A marketplace that only the user scope records is cloned once into the project scope, even when the install first moves a dependency (D-MF-04).

`import` reports each dependency an install changed on its own row under the plugin's marketplace, as `install` does: each move, and, when the install moved a dependency, every dependency it added or turned back on, and it keeps a dependency's `enabled: false` config entry when it turns that dependency back on. `apply` leaves out the dependencies a moved dependency's new version needs, because its own later step installs them (MISS-01). The background `autoupdate` cascade degrades the plugin it updates in place when that plugin is now only partly supported, but it never installs or moves a partly supported dependency: that dependency needs `--partial`, as on an install.

## What happens when an update is constrained by other plugins

An update respects the ranges that installed plugins require. If the ranges have no version in common, Pi skips the plugin and names the dependents that hold it back. Other plugins can still update. This rule applies to `update <plugin>`, `update <marketplace>`, a bare `update`, and background updates.

Pi checks the highest version within all those ranges first. If it excludes the Claude Code release this extension follows, a manual update can take an earlier version.

Every installed plugin in the same scope constrains, enabled or disabled. A disabled plugin keeps its declarations exactly as it keeps its files, so a plugin briefly turned off still holds the things it needs. Constraints are scope-local: a project-scope update reads project-scope declarations, and a bare `update` across both scopes evaluates each independently.

To choose a version, this extension first searches the plugin's release tags for the highest one inside the combined range -- the source repository's tags for a git-source plugin, the marketplace repository's own `<name>--v<version>` tags for a plugin whose entry is a relative path. For a compatible tag, Pi records both the version with its commit suffix and the tag version, as it does on install. When no tag is found -- including a repository with no release tags at all, and a marketplace whose tag list cannot be read -- the update resolves as it otherwise would, and the version that comes out is then measured against the same range. In range it proceeds; out of range it is skipped.

An update that finds no tag compares versions as Claude Code does: the recorded version against the one that resolved. A plugin recorded at a tag's commit, `1.2.0-a1b2c3d4e5f6`, therefore moves once to `1.2.0` at the same commit when no range picks that tag any more, and the record drops the tag's version. The next update finds `1.2.0` and changes nothing. `apply` reads no tags (D-23), so it never makes this move.

A plugin of the `anthropic-plugin-directory` marketplace gets no tag search at all, as in Claude Code. The update resolves the copy the marketplace lists and measures its declared version against the range, like any version that no tag picked. When the marketplace pins the plugin to the commit that the record already holds, the update reports `{up-to-date}` first. It fetches nothing and checks no range, as Claude Code does, so a range that rejects that version does not hold it. Autoupdate and `apply` do the same. `reinstall` still installs that commit again.

A marketplace entry that names its own commit is no exception. When a tag inside the combined range is found, the update moves the plugin to that tag, and the record stores the tag's version and commit. The dependents' ranges outrank the entry's pin, because a pinned commit outside a dependent's range is the conflict this check exists to settle.

A skipped update's row reads `{dependents constrain}`, and the `cause:` line says which of three situations it is -- the declared ranges admit nothing in common, no release tag satisfies them, or the version that resolved falls outside them -- and names the plugins holding it, marking any that are currently disabled. In parentheses it prints the ranges those plugins declared, separated by commas as Claude Code prints them, so you can find each one in its plugin's manifest. On the last of these, only the plugins whose own range rejects that version are named, with only their ranges; a plugin whose range the version satisfies never appears on the line. A version the line quotes keeps at most 64 characters, cut with `…`, as Claude Code cuts a version (D-PL3-12).

Every `cause:` line that prints declared or combined ranges bounds them as Claude Code does (D-PL3-10). A valid semver range shows as written. Any other text shows in curly quotes, cut to 64 characters with `…`. When the ranges together run past 200 characters, the line keeps the first 200, never stops inside a quoted range, and ends with `… (+N chars)`, where N counts the characters left out. The plugin directory refusal keeps its own 120-character bounds (D-PL3-09).

A plugin whose entry is a relative path and whose marketplace has no satisfying tag falls back to the marketplace's current copy, and that copy is then measured like any other version. When it is in range the update goes through and the row reads `{dependency current copy}` -- the same phrase an install uses for the same fact. When it is out of range the update is skipped. This differs from the install side, on purpose: on an install the alternative is having nothing, while on an update the alternative is keeping a copy that is already in range, so an update never knowingly moves an in-range plugin out of it.

An update or reinstall that a range admitted names that range and its holders on its row: the `(updated)` or `(reinstalled)` row's `cause:` line prints the ranges the holders declared and the holders, as Claude Code's update message does.

When the plugin is already at the highest version its dependents admit, the row still reads `{up-to-date}`, and the `cause:` line names the ranges its holders declared and the holders, so you can tell "nothing newer exists" from "nothing newer is allowed."

When the declarations of some other installed plugin in the scope cannot be read, the update or reinstall fails with `{unreadable}` and changes nothing. The `cause:` line names that plugin and says why. This is the same refusal that [the uninstall guard](#removing-a-plugin-other-plugins-need) makes. Repair or remove that plugin, then run the command again.

The skipped row is reported as a warning on every surface, including a background autoupdate, because the condition persists until a declaration changes.

## When a plugin needs another Claude Code release

This extension follows Claude Code 2.1.358. A new version of the extension can raise that release. A plugin can specify which releases it supports in `engines["claude-code"]`. The range in `plugin.json` takes precedence over the one in the marketplace entry. Pi ignores a value if it is not text, is blank, exceeds 4,096 characters, or is not a valid semver range. If neither file gives a usable range, any release fits.

`install`, `import`, and `apply` check each new plugin and its dependencies. If the offered copy excludes this Claude Code release, Pi can look for an earlier release. It searches an unpinned git source or, for a relative path, a git marketplace added without a ref or commit. Pi skips this search for the Anthropic plugin directory, pinned sources and background updates.

Pi tries up to five stable tags per plugin, newest first, within all dependency ranges. Tags use the marketplace entry name, for example `formatter--v1.2.0`. A tag must be older than the rejected version if Pi knows that version. If the tagged copy declares a version, it must match the tag. If it has no usable Claude Code range, the marketplace entry's range still applies.

Pi checks the dependencies of the selected copy before installing it at the tag's commit. The installed row explains which release fits and what the original offer required. Enabling a disabled dependency again or installing it directly to make it an explicit plugin keeps its recorded tag and commit.

If Pi cannot find a suitable release, it refuses the install and shows `{engines mismatch}` for the original offer. Update pi-claude-marketplace if the plugin needs a later release. If the range ends below the release above, a newer version of the plugin may fit. No flag overrides the check.

When you add a marketplace from a local folder, its relative paths can point to plugins you are developing. Pi installs, updates or reinstalls those plugins with a note about the range. Git sources in the same marketplace still have to fit.

A manual `update` or `marketplace update` can use the same five attempts to find a release newer than the installed one. `reinstall` can also use the same version. Neither search takes a lower version. Pi compares the version on the installed tag without the commit suffix. If Pi cannot determine a semantic version for the installation, it skips the search. You can still reinstall the recorded copy.

If no release fits, Pi keeps the installation, even for a disabled plugin. The row explains why the first offer failed. When a dependency must move, the same checks apply. If the move fails, the parent operation fails too. A dependency installed for the first time gets the same search as a new plugin.

A background update still checks dependency ranges. It silently skips an incompatible release without looking for an earlier one. `apply` can search for a new dependency but uses the catalog alone to move an installed one.

`pending`, startup and `apply` ignore incompatible releases they can identify offline. For a pinned commit outside the cache, only the marketplace entry is available. If only `plugin.json` excludes the release, the commit can appear once. After `apply` or an update reads and refuses it, previews omit that commit until this extension follows another Claude Code release.

An installed plugin keeps running. Startup and `/reload` leave it in place. You can disable and enable the recorded release even after you downgrade the extension. If the marketplace supplies a different release on enable, Pi checks that release. `reset` installs every plugin again, so a plugin that no longer fits can stay out after a reset. `info` shows incompatible ranges for the available and installed copies. `list` does not check the range, so it can still show `(upgradable)`.

## Removing a plugin other plugins need

If a marketplace renames or removes a plugin, `apply` keeps it while an enabled plugin in the same scope still needs the old name. Each load and each `apply` warns you and names that plugin. Once no enabled plugin needs the old name, the next `apply` makes the change. If you reset the scope, the old plugin is gone before the rebuild. A plugin that still requires it then fails with `{dependency failed}`.

Only required dependencies count toward the removal checks below. If an enabled plugin requires the plugin you remove, Pi saves no `enabled: false` for it, even if another plugin lists it as optional. The next `apply` installs that required dependency again.

`uninstall` removes a plugin that a layer declares even while another installed plugin in the same scope declares it as a dependency. Only an enabled plugin counts as a dependent here, as in Claude Code: a disabled plugin needs nothing while it is off (UNI-01). The row reads `{dependents unsatisfied}`, and its `cause:` line names each enabled dependent as `name@marketplace`. When only disabled plugins declare it, the row is the plain `(uninstalled)` one; enabling such a plugin later is refused until you install the dependency again. The plugin, its files and its record are gone when the command returns.

The next `/claude:plugin apply` installs the plugin again as a dependency, because an enabled dependent still declares it. If that install fails, `apply` disables each named dependent and tells you what to do: install the plugin again, or uninstall the dependent. `pending` lists these changes first, and a load only reports them. Nothing is lost while you decide, because a disabled plugin keeps its record. See [The load-time check](#the-load-time-check) for what `apply` reports.

To remove a dependent as well, uninstall it too. If the plugin arrived as a dependency, you can instead run `--prune` on the dependent. The dependent goes, and the plugin goes with it as an orphan (see the next section).

```text
/claude:plugin uninstall <dependent>@<marketplace> --prune
```

`/claude:plugin apply` applies the same rule. If you remove a plugin from the layers that declare it while another installed plugin still declares it, `apply` removes it with the plain row, and disables the plugin that declares it, which is left without its dependency. The next `apply` installs it again as a dependency, because the dependent still declares it, and enables the dependent again. To remove it for good, remove the dependents too. `pending` lists each of these changes before `apply` makes it.

A plugin that no layer declares, such as one installed only as a dependency, follows a stricter rule (LAYER-08). The command targets one layer: the base layer, or the local layer with `--local`. While an enabled plugin that the target layer declares needs the dependency, directly or through other enabled dependencies, a named `uninstall` of it is refused and changes nothing. The row reads `(failed) {dependents remain}`, and the `cause:` line names those plugins and says to uninstall them first. While only enabled plugins that the other layer declares need it, the command uninstalls nothing and reports a `(skipped) {dependents remain}` warning. The dependency is uninstalled only when no plugin needs it. This differs from Claude Code, which uninstalls the plugin and reports its dependents. The divergence is a recorded project decision (D-MF-03).

The check reads the declarations of every other installed plugin in the scope, offline, from each plugin's own manifest or its marketplace entry (D-05-06). If any one of them cannot be read, the uninstall is refused (D-05-07). This is a deliberate choice. This extension never removes a plugin on incomplete information. A declaration cannot be read in four cases: the plugin's marketplace no longer lists it, the marketplace manifest itself is unreadable, its `dependencies` value cannot be used, or the plugin's own manifest file exists but cannot be read. A plugin with no manifest file of its own (for example a git plugin whose clone is not on disk) is answered by its marketplace entry, and an entry with no `dependencies` value means the plugin declares nothing. A manifest file that exists but cannot be read never counts as one that declares nothing, because a damaged file may hide a dependency the plugin really declares. The refused row reads `{unreadable}`, and the `cause:` line names the plugin that could not be read. It says why in words that this extension writes, such as `not declared by its marketplace`, or that its marketplace manifest is missing, cannot be read, or is invalid. It leaves out the error text of a manifest that fails to load, because that text can come from the marketplace's own files. The simplest repair is to uninstall the plugin that cannot be read: the check never reads the plugin being removed, so that command is not refused, and the check passes for everything else afterwards. If that plugin should stay, repair its manifest file, or update the marketplace so the manifest lists it again. If the whole marketplace is stale, remove it instead. A marketplace remove reads the same declarations when the marketplace holds a dependency (see [Removing a marketplace](#removing-a-marketplace)), so first update a marketplace whose manifest broke, or fix the manifest of a path marketplace.

```text
/claude:plugin uninstall <unreadable-plugin>@<marketplace>
/claude:plugin marketplace update <name>
/claude:plugin marketplace remove <name>
```

This rule has one consequence to know about. Two plugins in one scope that are both missing from their marketplace manifests refuse each other's uninstall: each one is the other's unreadable declarer, so neither can be uninstalled first. `marketplace remove` is the exit when their marketplace holds no dependency, because it then reads no declarations. When it holds one, repair or update the marketplace manifest first.

## Pruning dependencies nothing needs

`uninstall <plugin> --prune` also removes every plugin in the same scope that arrived as another plugin's dependency and that no remaining installed plugin requires or lists as optional. This includes dependencies that a plain `uninstall` or `/claude:plugin apply` orphaned earlier, and it includes the dependencies of the dependencies it removes. The sweep repeats until nothing new qualifies (D-05-01 / D-05-02).

```text
/claude:plugin uninstall <plugin>@<marketplace> --prune
```

The sweep never removes a plugin you installed by name, whatever declares it. A dependency you later installed by name counts as installed by name (see [Installing a dependency by name](#installing-a-dependency-by-name)). It never removes a plugin that a remaining installed plugin, enabled or disabled, still requires or lists as optional. It never removes a plugin in the other scope. It runs only after the named plugin was removed: a refused or failed uninstall prunes nothing (D-05-03).

Each removed dependency shows its own `(uninstalled) {dependency pruned}` row under its marketplace. `--keep-data` covers every plugin the command removes, and the rows then read `{dependency pruned, data kept}`. When nothing qualifies, the command prints the plain uninstall row and nothing more. If one removed dependency fails to remove, the others stay removed and its row shows the failure (D-05-13). The failed plugin is still installed, so the dependencies only it declares stay too.

When the sweep removes a dependency that you disabled, it also deletes that dependency's `enabled: false` entry from each config file of the scope that has one, `claude-plugins.json` and `claude-plugins.local.json` (D-BG-1310). Claude Code deletes a pruned plugin's `enabledPlugins` entry whatever its value. Here an entry that turns the dependency on stays, so `pending` then lists the dependency's install, and `apply` installs it again. If a config file of the scope is invalid, the command refuses with `{unreadable}` before it removes a dependency. If a config file cannot be written, the command fails. Fix the file and run the command again.

A reload never prunes. An orphaned dependency stays installed until you run `--prune`, because its install record says that it arrived through another plugin (see [Where a dependency lands](#where-a-dependency-lands)). This matches Claude Code, which keeps orphaned dependencies on disk in case you reinstall a plugin that needs them.

## Pruning without uninstalling a named plugin

Run `prune` to remove orphaned dependency installs without uninstalling a named plugin first. The command selects the user scope by default. Use `--scope project` to select the project scope.

```text
/claude:plugin prune
/claude:plugin prune --scope project
```

Only records installed as dependencies qualify. A record stays if any installed plugin in the same scope requires it or lists it as optional, even when that plugin is disabled. A plugin installed by name also stays. The sweep repeats until no more records qualify. Each removed dependency has an `(uninstalled) {dependency pruned}` row under its marketplace.

Like `uninstall --prune`, `prune` deletes the `enabled: false` entry of each dependency that it removes from the config files of the scope. If its state save then fails, `prune` puts both config files back. A file that another program changed in the meantime keeps that change, the failure row names it, and the recovery backup keeps the original.

Run `prune --dry-run` to see the current candidates. The preview writes nothing to files or state. Each candidate has a `(will uninstall) {dependency pruned}` row. The preview reports candidates in the same order as a successful actual sweep of that snapshot. It does not reserve those candidates. A later actual command checks the current state again, so concurrent changes or a failed removal can change its rows.

```text
/claude:plugin prune --dry-run
/claude:plugin prune --scope project --dry-run
```

If no dependency qualifies, both commands report `Nothing to prune in user scope: no orphaned dependency installs were found.` for the default scope. The result is informational. Neither command needs a plugin name, while `uninstall <plugin> --prune` first removes the named plugin. When that uninstall finds no dependency to prune, it prints only the named plugin's plain uninstall row. A reload never prunes; run either explicit command to remove orphans.

## Removing a marketplace

`marketplace remove` uninstalls the plugins of the marketplace, and it treats their dependencies with the same care as `uninstall`. A dependency goes only when no plugin that stays declares it. This includes a plugin of another marketplace and a plugin that the other layer keeps. A dependency that stays keeps its marketplace recorded and listed, even when no layer declares that marketplace any more. A dependency that the remove takes shows a plain `(uninstalled)` row.

A remove from one layer takes only the plugins that layer declares, and only the dependencies that those plugins alone needed. The marketplace stays recorded while the other layer still declares it. A plugin installed as a dependency follows that rule even when the layer declares it.

A remove from one layer never uninstalls a plugin that a plugin it keeps still declares, such as a plugin of the other layer or of another marketplace. The remove is refused before anything changes. The row reads `{dependents remain}`, and the `cause:` line names the plugins that still need it. Uninstall them first, or remove the marketplace from the other layer too, then run the remove again.

To decide what stays, the remove reads what every installed plugin in the scope declares, but only when the marketplace holds a plugin installed as a dependency, or when a remove from one layer uninstalls a plugin. If one of those declarations cannot be read, the remove is refused before anything changes. The row reads `{unreadable}`, and the `cause:` line names the first plugin that could not be read. It says why in words that this extension writes, such as that its marketplace manifest is missing, cannot be read, or is invalid. It leaves out the error text of a manifest that fails to load, because that text can come from the marketplace's own files. To repair it, update that plugin's marketplace, or fix the manifest of a path marketplace. Then run the remove again.

```text
/claude:plugin marketplace update <name>
/claude:plugin marketplace remove <name>
```

## The load-time check

A dependency can go missing after the install that brought it in. You can uninstall it, disable it, or move it to another version. So `/claude:plugin apply` reads again what each installed plugin in the scope declares and checks it against what the scope has now. `pending` runs the same check, offline and without changing anything, and lists what `apply` would change. A load runs the check too, but it only reports what it finds (D-21).

A declaration is unsatisfied in three cases: the dependency is not installed, the dependency is installed but disabled, or the dependency's recorded version falls outside the declared range.

A dependency that is installed with some of its component kinds unsupported (partially installed) does not change the status of the plugins that need it. This holds on `list`, on `info`, and on an install row. Claude Code does the same: a plugin whose components fail to load stays enabled, and the plugins that need it are not affected. Only a missing, disabled, or out-of-range dependency changes them (D-PL3-06).

The check needs to read what every plugin in the scope declares. When it cannot read that for one plugin, it disables nothing in the scope on that pass, because it cannot tell which plugins are safe. It reports that plugin as a warning instead. The plugin stays installed and keeps loading. A plugin the marketplace no longer lists is read from its installed copy, so it blocks the check only when that copy is gone or has no manifest. The brace names the fault: `{not in manifest}` when the marketplace no longer lists the plugin and its installed copy cannot be read. A marketplace manifest fault gets the same token `list` and `info` show for it, such as `{unparseable}` for malformed JSON, `{invalid manifest}` for a schema-invalid manifest, or `{source missing}` for a missing one. The warning returns at every load and every `apply` until you update or repair the marketplace, or uninstall the plugin:

```text
● mp [project]
  ⊘ deploy-kit (failed) {not in manifest}
    cause: cannot read the dependencies of deploy-kit@mp: not declared by its marketplace, and its installed copy cannot be read
```

`apply` disables a plugin whose declaration is unsatisfied, and `pending` lists it first as `(will disable)`. Its skills, prompts, agents, MCP entries and hooks come off disk, so it stops loading instead of running against a dependency that is not there. Its install record stays, so nothing else is lost.

The row says which of the three cases the plugin hit. The `cause:` line names the remedy, and it names both plugins, so you can see what to repair and what to remove.

The dependency is not installed:

```text
● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "secrets-vault@mp" or uninstall "deploy-kit@mp"
```

The dependency is installed but disabled:

```text
● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Enable "secrets-vault@mp" or uninstall "deploy-kit@mp"
```

The dependency's recorded version is outside the declared range. This case carries its own reason, because its remedy is a different kind of action:

```text
● mp [project]
  ◍ deploy-kit v1.0.0 (disabled) {dependency version unsatisfied}
    cause: Update "secrets-vault@mp" to satisfy ^2.0.0, or uninstall "deploy-kit@mp"
```

The line names every constraint the dependent declared for that dependency, as written and separated by commas as Claude Code prints them. So a declared `^2.0.0` reads `^2.0.0`. The check itself still tests the intersection of those constraints.

The version arm can also fire on a dependency that carries no real semantic version. A dependency recorded as `hash-` plus 12 hexadecimal characters, or as a 12-character git commit, goes through the same normalization as any other recorded version (D-03-04), which reads an arbitrary digit run out of the hexadecimal string. That number fails almost any range that is not a wildcard. The dependent is then disabled at load time and the row tells you to update the dependency, but the dependency has no semantic version to move to. Two things clear it: declare no version constraint on that dependency, or use a dependency whose marketplace gives it a real version.

This disable is a consequence, not a choice you made. So this extension does not write it into the base config (`claude-plugins.json`) or the local config (`claude-plugins.local.json`). Those configs hold what you asked for. The install record carries a marker instead, and the check works that marker out again on every pass.

`apply` does not flip the plugin back and forth. While the dependency stays unsatisfied, later runs of `apply` leave the plugin disabled and report nothing new about it, and `pending` lists nothing for it. When you satisfy the dependency, the next `apply` enables the plugin again and drops the marker. `pending` lists that enable first. You edit nothing to lift it.

A disable you asked for is never lifted this way. The check lifts only the disable it applied itself.

A marketplace update can ship a new version of a plugin together with the newer dependency that version needs. One `apply` moves both, the dependency first, as a fresh install of the plugin would install both. `pending` lists both moves. The plugin is not disabled first, because the moves satisfy it. A plugin held disabled for its dependency's version, or after its own move failed, is never enabled ahead of its move: it moves and is enabled right after the moves it waits on land. `pending` lists that as one `(will update)` row, and `apply` reports one `(updated)` row. If its enable fails, that counts as a failed move, and the plugin keeps the version it had.

When a move in such a chain fails, nothing that waits on it moves:

- A move whose dependency did not land is not made, and the plugin keeps the version it had. The next `apply` tries again.
- A plugin whose own move fails after its dependency moved keeps that dependency moved. Only a git source keeps a copy of the version it runs, and that copy's own declarations count. A path-source plugin's files are the marketplace's, which already hold the version that failed, so its old declarations are unknown: `apply` disables it when the dependency moved for it, because the old dependency version did not meet its declared range.

Whatever lands, `apply` then judges every enabled plugin in the scope as it stands: what its marketplace entry declares, and for a git source what its installed copy declares, against each dependency's installed version and whether that dependency is enabled. A plugin held disabled counts as disabled. Each plugin that fails is disabled with the marker, together with every plugin above it, and its row names the cause: its own failed move, `{dependency failed}` with the dependency's name, or the ordinary remedy. `pending` and `apply` judge the plan by the same rules before anything runs: a plugin whose dependency stays disabled is not enabled, whether it is held down or a config enables it, and a plugin the plan leaves without a dependency is listed as `(will disable)`. A dependency the same `apply` installs counts as there. A plugin that stays as it was gets no row. Two cases are left alone: a plugin whose disable this `apply` already tried and was refused is not tried again, and when the declarations of a plugin cannot be read, the judgement disables nothing, as the load-time check does. A later `apply` enables a disabled plugin again only once the move it needs lands.

One broken dependency reaches every plugin above it in a single `apply`. If `a` needs `b` and `b` needs `c`, then disabling `c` disables both `b` and `a` on the next `apply`, not one of them per run. Enabling `c` again brings both back on the next `apply` too. This holds when you edit a config by hand: an `apply` that disables `c` because a config sets it to `enabled: false` also disables `b` and `a`, and `pending` lists all three first.

`/claude:plugin apply` also installs a dependency that the scope does not record. If an installed plugin declares a dependency with no install record, `apply` installs it through the same install cascade `install` uses, from the marketplace the declaration names, at a version inside every declaring plugin's range, and records it as installed for a dependency, not by name. The dependent stays enabled, or comes back up, in the same `apply`. `pending` lists the install first as `(will install)`, with no row for the dependent. The same holds when a config declares the missing dependency: `apply` installs it by name, and the dependent stays enabled and makes the move it waits on in that `apply`.

For this missing dependency, `apply` checks every eligible plugin that originally declared it. A declarer in the dependency's marketplace grants permission. A declarer from another marketplace grants permission when its marketplace lists the dependency's marketplace in `allowCrossMarketplaceDependenciesOn`. Any one of these declarers can authorize the original edge. The first `requiredBy` key provides a stable name for a refusal message; it is not the only authority checked. After that edge is authorized, the missing dependency becomes the root of its own install cascade. Its marketplace's list controls any new foreign dependency that it declares. For example, when A needs B and B needs C, A's marketplace controls A-to-B and B's marketplace controls B-to-C.

A refusal installs nothing from that cascade. The command does not add a marketplace for you. Install the missing dependency by name first, or add its marketplace to `allowCrossMarketplaceDependenciesOn` in an original declarer's marketplace manifest. If the refusal concerns a dependency inside B's cascade, edit B's marketplace manifest instead. Then run `/claude:plugin apply` again. The dependent remains disabled until its declaration is satisfied.

```text
● mp [project]
  ● secrets-vault v1.0.0 (installed) {dependency installed}
  ● deploy-kit v1.0.0 (installed)

Reconcile: 2 successes
```

A load does not install anything, unless a config turns `autoapply` on. The dependency stays missing until you run `/claude:plugin apply`, and `pending` lists the install. With `autoapply` on, each load runs `apply` itself.

A dependency that is installed but disabled is not enabled by `apply`. The row still tells you to enable it or uninstall the dependent.

When the install fails, the dependency gets its own row naming the reason. The dependent stays disabled with the install remedy. Nothing is left half installed. The next `apply` tries again.

```text
A plugin operation has failed.

● mp [project]
  ⊘ secrets-vault (failed) {dependency failed}
    cause: Dependency "crypto-core@mp" is not declared by its marketplace.
  ◍ deploy-kit v1.0.0 (disabled) {dependency unsatisfied}
    cause: Install "secrets-vault@mp" or uninstall "deploy-kit@mp"

Reconcile: 1 failure, 1 warning
```

## Why a dependency can fail

Each cause shows as a reason in braces on the failing dependency's own row. This table names every reason the cascade can show.

| Reason                               | What it means                                                                                                                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `{engines mismatch}`                 | The dependency does not support the Claude Code release this extension follows.                                                                                                                                                                  |
| `{no matching version}`              | The tag list was read. No `<plugin-name>--v<version>` tag in it satisfies the constraint.                                                                                                                                                        |
| `{version conflict}`                 | Two declarations ask for version sets that do not overlap, or the copy already installed falls outside the constraint and cannot move into it.                                                                                                   |
| `{already installed}`                | Joins `{version conflict}` when the copy that fails the constraint is the one already on disk. The row also shows its recorded version.                                                                                                          |
| `{constraint too complex}`           | The declarations pass one of the two size limits above.                                                                                                                                                                                          |
| `{invalid version constraint}`       | The text is not a range the evaluator can read.                                                                                                                                                                                                  |
| `{network unreachable}`              | The tag list could not be read. The network did not answer.                                                                                                                                                                                      |
| `{authentication required}`          | The tag list could not be read. The source repository refused the credentials.                                                                                                                                                                   |
| `{unreadable}`                       | The tag list could not be read, for a reason that is neither of the two above.                                                                                                                                                                   |
| `{not in manifest}`                  | The named marketplace has no entry with that plugin name.                                                                                                                                                                                        |
| `{dependency marketplace not added}` | You have not added the marketplace the dependency names.                                                                                                                                                                                         |
| `{cross-marketplace}`                | The root marketplace does not allow this new dependency's marketplace. Install the dependency by name first, or add its marketplace to the root allowlist.                                                                                       |
| `{dependency cycle}`                 | A plugin depends on itself, directly or through a chain of other plugins.                                                                                                                                                                        |
| `{invalid manifest}`                 | The `dependencies` declaration cannot be used. An element breaks a character rule, or it carries a `sha`. Or the id of the plugin you named breaks the plugin id rule; the `cause:` line then gives Claude Code's invalid-id message (D-PL3-04). |
| `{dependency failed}`                | Shown on the row of the plugin you named, when one of its dependencies is what failed, and on the row of every other dependency the failed install would have installed (D-PL3-01).                                                              |

The three "could not be read" reasons are deliberately separate from `{no matching version}`. A list that could not be read is a different fact from a list that held nothing usable.

The failing dependency can be one the plugin you named never declared. A dependency that is already installed but disabled is walked like any other, so its own declarations can fail the install with any reason in this table -- `{not in manifest}`, `{dependency marketplace not added}` or `{dependency cycle}` among them -- and the row names the disabled dependency as the one that declared it. A dependency that is already installed and enabled is not walked, so nothing below it can fail an install.

The unadded marketplace is the one cause with a trust rule behind it. This extension adds no marketplace and clones no repository to satisfy a dependency. So a plugin cannot introduce a new source of code by declaring a dependency against it. If you want that dependency, add its marketplace yourself first.

```text
/claude:plugin marketplace add <owner>/<repo>
```

## What a failure does to the install

One failing dependency fails the whole install. This extension then removes every plugin the command installed, including the dependencies that had already succeeded. A dependency that was installed before you ran the command is not touched.

The failure lists every dependency the command would have installed. The one that failed carries the reason. Each other one gets a `{dependency failed}` row. A dependency that was already installed and left alone gets no row. Three cases still list one failed row: the plugin you named fails on its own, a step of a dependency move fails, or a marketplace read fails during the walk (D-PL3-15).

Nothing is left half-installed. After you fix the cause, run the same command again. It starts from the same state as the first attempt.

## Further reading

- [`docs/plugin-enablement.md`](plugin-enablement.md) -- what decides whether an installed plugin is enabled, including how a plugin required by another one is turned on through its own record.
- [`README.md` -- Plugin configuration files](../README.md#plugin-configuration-files) -- the user-facing introduction to the base config (`claude-plugins.json`) and the local config (`claude-plugins.local.json`), which name the plugins you asked for.
- [Claude Code plugins reference](https://code.claude.com/docs/en/plugins/manifest-reference) -- the upstream field reference for `dependencies`.
