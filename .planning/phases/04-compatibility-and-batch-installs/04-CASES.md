# Phase 4 browser cases and evidence contract

This file records the cases of compatibility, Partial, Map model, remote plugins, the selection and the batch install. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [04-CONTEXT.md](04-CONTEXT.md).

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`, and one that the pin can run up to a step into `firstOnlyInPi`. The comparison case then has a route with the nearest screens that both sides have.

The letters are H for the form of one plugin, J for remote plugins and the ends of an install, Q for the selection, U for the batch, and V for Retry of a batch.

## Production feature files

| Feature | Cases |
| --- | --- |
| [install.feature](../../../features/plugin/tui/install.feature) | J1-remote, J3-unavailable, J5-cancel |
| [install-results.feature](../../../features/plugin/tui/install-results.feature) | J9-broken, U14-omits |
| [install-partial.feature](../../../features/plugin/tui/install-partial.feature) | H1-partial, H1-refused, H3-model, H4-long, H8-options, J2-omits, J6-consent, J7-moved, J8-named |
| [install-scope.feature](../../../features/plugin/tui/install-scope.feature) | H5-scope, H6-second, H7-offer |
| [retry.feature](../../../features/plugin/tui/retry.feature) | J4-fail, V1-again, V2-rest, V3-other, V6-more, V7-hidden, V8-user, V8-project, V9-user, V9-project, V10-parts, V11-option, V12-off, V13-version, V17-needs, V18-newer, V14-open, V15-others, V16-declared, V4-declared |
| [selection.feature](../../../features/plugin/tui/selection.feature) | Q1-box, Q2-click, Q3-keep, Q4-none, Q5-market, Q6-ends, Q7-removed, Q8-scope |
| [install-many.feature](../../../features/plugin/tui/install-many.feature) | U1-two, U2-one, U3-scope, U4-fail, U5-list, U6-follow, U7-mixed, U8-partial, U9-none, U10-names, U11-known, U12-dependency, U13-message, U15-progress, U16-cancel, U17-closed, U18-one, U19-brought, U20-quick, U21-joined, U22-lacks, U23-scoped, U24-nofit, U25-late, U26-held, U26-part |
| [reload-now.feature](../../../features/plugin/tui/reload-now.feature) | V5-journey |

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs` and `scripts/tui-reference.mjs` ask this list by the name of the entry. No rule reads a phase number. Outside the milestone `plugin-browser-tui` of STATE.md the list counts as empty.

| Entry | What it hides | Ends with |
| --- | --- | --- |
| `plugin updates` | `Update now`, `Reinstall`, `Update plugins`, `Reinstall plugins`, `Prune unused dependencies`, and the spare row that `Reinstall` takes from a page. `Actions ^A` on Installed where no plugin comes from git | Phase 5. The entry ended on 2026-12-27 (05-07) |
| `removal options` | `[ ] Keep data`, `[ ] Prune unused dependencies`, and the keys that clear Prune on the pin | Phase 5. The entry ended on 2026-12-26 (05-02) |
| `marketplace actions` | The rows and controls that change marketplaces, Bootstrap, and the guidance of an empty Browse | Phase 6 |
| `pending` | The tab Pending in the full and in the compact strip | Phase 7 |
| `autoapply` | The row in Settings and its second row | Phase 7 |
| `import`, `reset` | Each row in Settings and its description | Phase 8 |
| `help` | The row in Settings, its description, and `? help` in the footer | Phase 8 |

A plan ships a control by deleting its entry and every rule that names it. The self-test "every control that Pi lacks has a rule, and every rule has its control" fails while one of the two is left. "each row of a control that Pi lacks goes with its entry, and stays without it" draws every row of the list. No plan adds an entry or widens a rule. The entry `selected plugins` ended with 04-05.

These rules have no end, because each is a decided difference. They come from [03-CASES.md](../03-fetch-messages-and-reload/03-CASES.md):

- D-PBT-06: the marker of a question in a terminal without inverse styling.
- D-PBT-07: installed names in alphabetical order on the page of a marketplace.
- PBC-04: the line `Dependencies:` in Info, and `Requires mcp` where the pin names the MCP implementation.
- PBC-05: `nameFetch`, the command of a fetch in Messages.
- PBO-05: `leaveFailure`, the page after a failed operation. The form of a batch stays on both sides, so the rule leaves it alone.

## The ends of a typed install

`installOutcome` in `edge/browser/install-outcome.ts` reads the status and the reasons of the row, never its text.

| Row | End | What the browser says |
| --- | --- | --- |
| `installed`, also with `already installed` or `dependency promoted`, and `disabled` with `installs disabled` | `installed` | As before |
| `partially-installed` | `partial`, with the reasons that name an omission: `lsp`, `unsupported component`, `unsupported hooks`, `unsupported mcp`, `options not set` | A success that says `Omitted: <reasons>.` and, for `options not set`, `Some options are not set.` The other reasons stay notes |
| `partially-available` | `needs-partial` | The browser reads the offer again and stays on the form, with the choices of the user, Info from its first line, and `<name> needs Partial.` |
| `unavailable` | `unavailable` | `This plugin is unavailable and cannot be installed.` Info has the place of the form, and the message has no Retry |
| `failed` | `failed` | As before |
| Any other | none | As before |

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| J9-broken (Pi only, both MCP implementations) | `app@gits` was fetched while it could be installed. Then its repository gets a malformed server. The install says that the plugin is unavailable, Info shows `Status: unavailable` and `⊘ malformed mcp`, and Escape goes back to the page of the plugin. The Project scope declares and records no plugin | `wrong reason` |

## The form of one plugin

The form has these rows in this order: Info, the warning, Scope, Configuration, Partial, Map model, `Install`. A choice with one possible value is a text row. Info of the form shows the status and the version, what Pi leaves out, the options without a value, the supported kinds, the reasons, missing companions, runtime facts and the description. When no row names what is left out, as with an output style, the reasons take that place.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| H1-partial (both MCP implementations) | The page has `Install`, `Info` and `Install shows what Partial will omit.` The form starts on Configuration and names the hook and the server below the status. `Install` says `⊘ app needs Partial.`, keeps the marker and writes nothing. With Partial on, the skill is staged and the hook and the server are not. The result names both reasons, and the message has `--partial`. After Reload Pi has the skill | `lost omission` |
| H1-refused | `Install` without Partial does not try to lock the scope | `double lock` |
| H3-model | The form opens on `Install`. With Map model on, the file of the agent has `model: claude-sonnet-5-5`. The result warns about `pi-subagents` and installs. The message has `--map-model` | `lost model`, on disk |
| H4-long | At 60×20 the warning, the choices and `Install` keep their rows below six omissions and a long description. `PgDn` and the wheel move only Info. The arrows move only the marker, also up to the first choice | `wrong range` |
| H5-scope | Both options stay on and the marker stays on Scope when the scope changes. The install goes to Project, and its message has `--partial --map-model` | `lost focus` |
| H6-second (Pi only) | `app` 1.0.0 is in Project, and its User marketplace now has 2.0.0 with a command. `Install in User scope` shows 2.0.0 and `Commands · supported` | `stale offer` |
| H7-offer (Pi only) | User has an `app` that needs Partial, and Project has one that does not. The form follows the scope and keeps both options and the marker | `stale offer` |
| H8-options (Pi only) | The sentence of the `info` command names the option without a value. Without Partial the install is refused. With it the result says `Some options are not set.` | `lost omission` |
| J7-moved (Pi only, both MCP implementations) | `app@gits` was fetched while Pi supported all of it. Then its repository gets a `ws` server. The command refuses. The form stays with Map model on, shows the server as left out, and says `⊘ app needs Partial.` Nothing is declared or recorded. The page behind the form names the server too | `lost omission` |

## Remote plugins

The plugin `ghp@gits` comes from an unpinned git repository, and `gits` is in Project. An install of a plugin that was not fetched has three steps, and the browser makes one call for each:

1. The typed `fetch`, in the scope of the source. The row says `Fetching ghp…   Cancel ^X`. A stop or a failure ends the install here.
2. The typed `info` with the check of the marketplace. The row says `Installing ghp…` from here on, and nothing can be canceled.
3. The typed `install` with the offer that step 2 read. It runs only when nothing is left out, and never with `--partial`.

| What step 2 finds | What the browser does |
| --- | --- |
| `available` | It installs. A Partial that was on is not in the command, because nothing needed it |
| `partially-available` | Nothing runs. The form stays with the choices of the user and shows the new offer. It says `<name> needs Partial.`, or with Partial on `Check what Partial omits, then install again.` |
| `unavailable` | Nothing runs. Info has the place of the form and says `This plugin is unavailable and cannot be installed.` |
| `remote`, because another Pi removed the source again | It installs, and the command gets the source itself. The command has no `--partial`, so it refuses what Pi would leave out |

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| J1-remote | The page has `Install`, `Fetch` and `Info`. The form says that the compatibility is unknown, and the git host got no request until then. One more Enter installs. The host log has the download and the read of the typed command. The message shows only the install command | `missing skill`, on disk |
| J2-omits (both MCP implementations) | The repository has a `ws` server. `⊘ ghp needs Partial.` stands on the form with version 1.0.0 and the server. Nothing is declared or recorded. With Partial on it installs and names `unsupported mcp` | `write on cancel`, on disk |
| J3-unavailable (both MCP implementations) | The manifest has a malformed server. Info has the reason, nothing is declared or recorded, and the page of the plugin has `Fetch` and `Info` alone | `wrong reason` |
| J4-fail | The git host answers 404. The page says `⊘ Install failed for ghp: source missing.`, the marker is on `Install`, and no file of a scope changed. When the host serves again, `Retry` in Messages installs | `lost retry` |
| J5-cancel (Pi only) | The host holds the response. `Ctrl+X` says `⊘ Install canceled for ghp.`, the host sees the request end early, and no file of a scope changed | `lost cancel` |
| J6-consent (Pi only, both MCP implementations) | As J2, with Partial on before the first `Install`. No file of a scope changed, the box is still on, and the form says `⊘ Check what Partial omits, then install again.` One more Enter installs | `write on cancel`, on disk |
| J8-named (Pi only, both MCP implementations) | `ghp` was fetched and needs Partial for its server. While the form is open, the repository also gets a hook that Pi leaves out. The result names `unsupported hooks` and `unsupported mcp` | `lost omission` |

## The selection

A plugin that can be installed has a box before its mark: `available`, `partially-available` or `remote`, on Browse and in the catalog of a marketplace. Every other row has four blanks there. `selection.ts` holds the rules, and `footer-hints.ts` the row of keys.

The key of a check is the name of the plugin with the name of its marketplace, so the rows of both scopes share it. The members, those that `i` installs, are computed from the lists each time. A check ends when the plugin came into a scope, by an install of this browser, as a dependency or by another Pi. It ends too when a fetch or an Info finds the plugin unavailable, and when a refresh leaves no row of it that can be installed. It stays while a catalog of its marketplace cannot be read, but then the plugin is no member.

`currentPickerScreen` drops an unchecked box and four blanks before a mark, on both sides, so that the older scenarios keep their rows. A checked box stays. The step `the plugin browser shows these boxes:` shows every box, and the comparison sees every cell.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| Q1-box | With all statuses shown, the partial, the remote and the available plugin have `[ ]`. The installed and the unavailable one have blanks, also in the catalog of the marketplace. After `Space` the row says `[x]`, and the hints say `Space deselect · i install 1`. `Space` on the unavailable row changes nothing, and its hints have no `Space` | `wrong check` |
| Q2-click | One click on `[ ]` checks the row that the marker is not on. One click on a name moves the marker and changes no box. The second one opens the page | `wrong check` |
| Q3-keep | `app` and `kit` are checked. With the search `kit` the hint is `i install 2 (1 hidden)`, and with a filter that shows no plugin `i install 2 (2 hidden)`. After another tab and `Disable plugin` of a third plugin both boxes are still checked | `lost hidden count` |
| Q4-none | With `app` checked, the search `zzz` matches nothing. While the field is open, `i` is text. After `Enter` the hint is `i install 1 (1 hidden) · type to search`, and `i` opens the form of `app`. With a filter that leaves no row the hint is `i install 1 (1 hidden) · Ctrl+F filters` | `lost hidden count` |
| Q5-market | One plugin of each of two marketplaces is checked. On the page of `tools` the hint is `i install 1`, and the form has `app` alone. The one of `extras` stays checked | `wrong selection count` |
| Q6-ends | `ghp` and `app` are checked. The fetch finds a server of `ghp` that no program can read. On Browse the hint is then `i install 1`, and with the unavailable plugins shown `ghp` has no box | `wrong selection count` |
| Q7-removed | A typed command removes the marketplace `extras` under the open browser. After the next refresh the hint is `i install 1`. When `extras` is there again, its plugin is not checked | `wrong selection count` |
| Q8-scope | Three plugins of User are checked. `app` goes to Project: `✓ Installed app in Project scope.` Its row in User stays available without a check, and the other two stay checked. Their batch into Project installs both | `wrong check` |

## The batch

`i` opens one form for all members. The press of `Install N plugins` fixes the members, the choices and the source of each marketplace. `batch.ts` then runs one typed install for each member, one after the other. A member that needs Partial while it is off runs no command. `--partial` goes only to a member whose content was known at the press.

A form for one checked plugin has the title and the last row of a batch, and the offer of a form for one plugin. Its install is the one of that form, with Cancel during a download.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U1-two | `app@tools` and `kit@extras` are in User. One form, one Enter: `✓ Installed 2 plugins.` Both are declared, recorded and staged in User, and Project has no file of declarations. Their rows are gone, no hint names `i install`, and the message lists both commands in the order of the list | `missing skill`, on disk |
| U2-one | The form says `Install · 1 plugin` and has the offer of `app`. The user changes the scope to Project: `✓ Installed app in Project scope.` In the catalog of the User marketplace `app` is still available, and its box is not checked | `wrong selection count` |
| U3-scope | `app` is only in User and `kit` only in Project. The form of both has one scope, `Project (this repository)`, because Project may use a marketplace of User and not the other way round. The form of `app` alone has both scopes and starts in User | `wrong scope` |
| U5-list | `Selected plugins` has a row for each of three plugins, with its marketplace, and a description of two lines at most. A row opens the page of the plugin, with the whole text in Info. On the way back the list marks the same plugin, and the form still has Partial on | `lost member` |
| U6-follow | The user installs one plugin after the other from the list. The list and the title of the form then have two plugins and one. The form of the last one has its offer. After the last install Browse shows, and no page of a batch without plugins | `wrong selection count` |
| U20-quick | `app` and `kit` are in User. The form of both starts in User. `Left` for Project and the keys to `Install 2 plugins` come before the browser draws again, and both are in Project. Before, the keys after `Left` acted on the scope that the user had just left | `lost sibling`, on disk |
| U22-lacks (Pi only) | `app` is in both scopes, but the catalog of Project does not have `kit`. The form of both has one scope, User | `wrong scope` |
| U23-scoped (Pi only) | `app` needs Partial in User and not in Project. `Selected plugins` and the page that its row opens show the offer of the chosen scope, also after a change of the scope: `⊖` with 1.0.0, then `○` with 2.0.0 | `stale offer` |
| U24-nofit (Pi only) | `app` is only in Project and `kit` only in User. No scope fits both, so the form has both scopes. In User the result says `Installed kit in User scope. Failed: app.`, and the message shows `--partial` only for `kit`, although Partial was on | `forged action` |

The first install into Project takes the marketplace of User along (D-MF-04). So the check before the next one accepts a marketplace that the same batch just added, when it has the source that the user saw. A first plugin can bring a marketplace and still fail, or bring one that only its dependency uses. So after the first command of a batch the check of every later plugin accepts such a marketplace, however that command ended (U19). `batch.test.ts` and `browse.test.ts` have the two refusals: another source, and a declaration in Local alone for a Base install.

### What a batch reports

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U4-fail | One plugin of each outcome, and none is fetched. `⊘ Installed kit. Failed: gone. Needs Partial: part. Unavailable: bad.` Only `kit` is on disk, and one reload notice stands. `gone` and `part` stay checked. The message has a line for each of the other three, with the causes of `gone`, and `Open plugin` opens `kit` | `wrong selection count` |
| U7-mixed | `✓ Installed app. Needs Partial: part. Unavailable: ghp.` The list shows, `part` is still checked, and only `app` is on disk | `lost names` |
| U8-partial | Two plugins that need Partial, with Local and Map model chosen before. `⊘ Needs Partial: app, kit. See Selected plugins.` The form stays with these choices, and nothing changed on disk. With Partial both install into Local | `write on cancel`, on disk |
| U9-none | Two remote plugins with broken manifests. `⊘ Nothing installed. Unavailable: fmt, ghp.` on Browse, and no box is checked | `wrong reason` |
| U10-names | Five plugins need Partial, at 60×20: `⊘ Needs Partial: app, fmt, kit and 2 more. See Selected plugins.` on two rows | `lost names` |
| U13-message | The message of a batch has the scope and one command for each plugin, with the flags that it got, and no `Open plugin` | `forged action` |
| U18-one | One checked remote plugin downloads with Cancel. After Cancel it is still checked. After the download its form names the server that Pi leaves out | `lost cancel` |

The message of a batch has a line for each member that was not simply installed, in the order of the run. A failure has its reason and causes, a member that needs Partial or is unavailable has the reasons that a command gave, and an installed member has what it lost. Every line passes the redaction of a single result.

Where the browser goes, when the user is still on the form:

| Result | Page |
| --- | --- |
| Something was installed | The list that opened the form |
| Nothing was installed, and plugins are left | The form, with its choices and its marker. For one plugin, with its Info from the first line |
| Nothing was installed, and no plugin is left | The list |

One checked plugin keeps the pages of a single install. After a failure its list shows, with the plugin still checked.

### Consent and dependencies

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U11-known | `part` is known, `ghp` is remote. With Partial on: `✓ Installed part. Needs Partial: ghp.` `ghp` is not on disk and stays checked. The message shows `--partial` only for `part`. The next form names the server that Pi leaves out, and a second consent installs it | `missing skill`, on disk |
| U12-dependency | `app` depends on `lib`, and both are checked. `✓ Installed 2 plugins.` The record of `lib` says `explicit`. After `uninstall app@tools` and `prune`, `lib` is still installed | `pruned dependency`, on disk |
| U19-brought (Pi only) | `app@tools` depends on `lib@extras`, and all of them are in User. `app`, `lib` and `kit@extras` are checked and go to Project. The first install takes both marketplaces along, and all three are installed. The record of `lib` says `explicit`. Before, `lib` and `kit` failed with `The marketplace changed.` | `kept dependency`, on disk |
| U14-omits | `app` depends on `lib`, which has a hook that Pi leaves out. Without Partial: `⊘ Install failed for app: dependency failed.`, and the message has the cause of `lib`. With Partial: `✓ Installed app. lib@tools: Omitted: unsupported hooks.` | `lost omission` |
| U25-late (Pi only) | `app` has Partial and depends on `fan`, which is remote and needs Partial after its download. `app` runs first and brings `fan` in. `⊘ Installed app. Installed as a dependency: fan. See Messages.` The message also says that `fan` needs Partial. `Retry` makes `fan` explicit without a question, because no file changes: `✓ Installed fan. It stays partially installed at version 1.0.0.` | `wrong reason` |
| U26-held (Pi only) | `fan` is the same, and `kit` depends on it and runs after it. `fan` needs Partial, so `kit` gets no `--partial` and fails: `⊘ Nothing installed. Failed: kit. Needs Partial: fan. See Messages.` The scope has no plugin. A second `Install` in the form installs both, because the user now sees what Pi leaves out. Before, `kit` brought `fan` in without a consent | `lost names` |
| U26-part (Pi only) | The same, but `kit` has a hook of its own that Pi leaves out. `kit` runs no command: `⊘ Needs Partial: fan, kit. See Selected plugins.` The scope has no plugin. Before, Info named no dependency of such a plugin, so `kit` kept `--partial` and brought `fan` in | `lost names` |

The form cannot know what a dependency loses, because an offer names only the parts of its own plugin. This limit is accepted (T-04-21): Partial also covers the plugins that a plugin needs. An install can bring in or update such a plugin without parts that no form named. This holds for a plugin that is not checked or is already installed. It also holds for a checked remote one that comes in before its own turn, or whose own install failed before anybody could read it. Retry has the same limit. The result names each loss.

The check before an install lets a plugin pass whose record in the target scope says `dependency`. The typed install then makes it explicit, or refuses it because it lacks parts. The browser then reads the record again. While the record still says `dependency`, the refusal is a missing Partial. If another Pi made it explicit since the check, it is `already installed`. Any other installed plugin counts as already installed.

The first install of a batch declares the marketplace in its own configuration. So the check accepts a marketplace that the same batch just declared, also in the scope that had it. Without this U8 failed for its second plugin after a change to Local.

## Progress, Cancel and Retry of a batch

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U15-progress | Three remote plugins, whose downloads wait. `Installing three@gits: 1 of 3 done   Cancel ^X`, then `Installing two@gits: 2 of 3 done` without Cancel, where `Ctrl+X` does nothing. A second `Enter` is refused | `lost progress` |
| U16-cancel | Cancel while the second plugin downloads. That one finishes. `⊘ Installed 2 plugins. Not started: two. See Messages.` The host got no request for `two`, its files and its record do not exist, and it stays checked | `started member`, on disk. `lost cancel` also fails, at the row with Cancel |
| U17-closed | `Ctrl+C` during the second plugin. It finishes in the background, and `two` is not started. The next browser shows the result, and `Retry` in its message installs `two` | `lost retry` |
| U21-joined (Pi only) | `app` depends on `lib`, and both are checked. Cancel while `app` downloads. The result says `⊘ Installed app. Installed as a dependency: lib. See Messages.` The record of `lib` says `dependency`, and its check ended. `Retry` makes it `explicit` without a question, although `lib` was remote before | `wrong reason` |

A stop counts only between two plugins. The typed install changes several files under a lock, so it never gets the signal. A plugin that only lacks Partial does not count as one that is left, so no Cancel stands there without an effect.

When a plugin failed, did not start or needs Partial, the browser reads the lists once more after the last command, also when it is closed. A plugin that nothing declares and that is installed by then came in as a dependency. The message says so and keeps the reason why it has no installation of its own. Any other installed one is `Already installed`. The read waits two seconds at most and cannot fail the result. Without an answer each plugin keeps its first result.

### Retry

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| V1-again | Another process holds the lock of the scope. `⊘ Install failed: lock held. See Messages.` The form stays, and both plugins stay checked. After the lock is free, `Retry` installs both without a form, ends both checks, and the old message has no `Retry` any more | `wrong check` |
| V2-rest | Two remote plugins from User into Project, with Local and Map model. The host does not find `one`. After it is back, `Retry` sends requests only for `one`, declares it in Local, and its agent has the mapped model | `wrong layer`, on disk |
| V3-other | Both failed, and another Pi then installs `app`. `Retry` installs only `kit`, and its message has one command | `changed sibling`, on disk |
| V4-declared | `claude-plugins.json` declares `app`, and its install failed. The message offers `Retry`, which installs it. Before, a declaration alone took `Retry` away | `lost retry` |
| V6-more (Pi only) | `app` needs Partial for one hook, and its first attempt failed. Then its folder gets a second hook that Pi leaves out, with the same version. `Retry` opens the form, which names both hooks and says `⊘ The offer changed. Check it again.` Before, `Retry` installed with `--partial` | `lost omission` |
| V7-hidden (Pi only) | The source of `tools` changes only in the value of its query, which the screen never shows. `Retry` opens the form with the same sentence. Before, it installed. Neither value is on the terminal | `wrong reason` |
| V8-user, V8-project (Pi only) | `lib` has no version, and its marketplace is in User. `app` brings it in, and Cancel stops the batch. `Retry` installs `lib` into the chosen scope without a question. Before, the form asked, and it offered only the other scope | `wrong reason` |
| V9-user, V9-project (Pi only) | The same, but `lib` has version 1.0.0, and before `Retry` its source gets version 2.0.0 and another skill. `Retry` asks nothing and says `✓ Installed lib. It stays at version 1.0.0.` The record says `explicit` with version 1.0.0, and the new skill is not on disk. Before, the form showed version 2.0.0, and its Install kept 1.0.0 | `newer version`, on disk |
| V10-parts (Pi only) | `kit` and `lib` need Partial, and `app` brings both in. `Retry` installs both with `--partial`. Before, it took the consent away and said `Needs Partial: kit, lib. See Selected plugins.`, but their checks had ended | `wrong reason` |
| V11-option (Pi only) | `app` has a hook that Pi leaves out, and `kit` an option without a value. Both failed. Then `kit` gets a second such option. `Retry` runs no command and says `⊘ Needs Partial: app, kit. See Selected plugins.` Before, it installed both with `--partial` | `false success` |
| V12-off (Pi only) | `lib` came in as a dependency, and the user disabled `app` and then `lib`. `lib` gets another skill. Its install would copy files, so `Retry` opens its form. The form names only the scope that the user chose and says `⊘ The offer changed. Check it again.` | `wrong scope` |
| V13-version (Pi only) | `app` has a hook that Pi leaves out, and `kit` is whole. Both failed. Then `kit` gets version 2.0.0. `Retry` says `✓ Installed kit. Needs Partial: app.` Before, `app` kept `--partial`, and so did `kit`, whose new version nobody had seen | `lost names` |
| V17-needs (Pi only) | `app` and `kit` each have a part that Pi leaves out, and both failed. Then `kit` gets the dependency `new`, which has such a part too, with the same version. `Retry` runs no command and says `⊘ Needs Partial: app, kit. See Selected plugins.` Before, it asked nothing and brought `new` in with `--partial` | `false success` |
| V18-newer (Pi only) | `kit` has a hook that Pi leaves out. `app` brings `lib` in, and Cancel stops the batch before `kit`. Then `lib` gets version 2.0.0, which leaves a part out. `Retry` makes `lib` explicit and says `✓ Installed lib. Needs Partial: kit.` Before, `kit` kept `--partial`, which can also update `lib` | `lost names` |
| V14-open (Pi only) | `app` has a hook that Pi leaves out, and it failed because the files of `util` were missing. `zed` turned out to need Partial. The files come back. `Retry` opens the form of `app` with Partial off and says `⊘ app needs Partial.` Before, it installed `app` with `--partial` | `wrong check` |
| V15-others (Pi only) | The same with `kit`, which is whole and depends on `util` and `zed`. `Retry` says `⊘ Nothing installed. Failed: kit. Needs Partial: app. See Messages.` The message names `zed` with its reason. All three stay checked, and the form of the batch installs them after a new consent. Before, `kit` brought `zed` in with `--partial` | `lost names` |
| V16-declared (Pi only) | `claude-plugins.json` declares `lib` without an install. `app` brings it in, and Cancel stops the batch. The result calls it `Installed as a dependency`, its message says why, and `Retry` makes it explicit. Before, the result said `Already installed` and gave no reason | `lost retry` |

The message keeps for each plugin its command, the scope of its marketplace, a hash of its source, and what Info said just before the first command. `Retry` reads the lists and Info of each plugin that is left. It compares Info with Info and never with a list, because a list shows the installed version in place of the offer. `isSameOffer` in `retry.ts` is the only rule, for one plugin and for several.

| What changed since | What Retry does |
| --- | --- |
| The plugin is installed in the scope, in either file | Leaves it out |
| It is unavailable, or its marketplace is gone | Leaves it out |
| The first attempt declared the marketplace in the target scope, or took it along from User | Goes on. The source is the same |
| The marketplace has another source | Runs no command, and says `The marketplace changed. Check the offer again.` |
| Anything that Info says of the last plugin, or Info cannot be read now or could not be read before | Opens its form in the chosen scope. An option without a value counts too |
| What Partial leaves out of one of several plugins, or nobody can compare it | Runs all of them without `--partial`. A plugin that needs it then says so and stays checked (T-04-26) |
| Something else of one of several plugins, also of an enabled dependency | Runs all of them without `--partial`, as in the row above |
| Info now says for a remote plugin that it leaves nothing out | Goes on. The user agreed to a download that leaves nothing out |
| It came in as a dependency | Installs it, which makes it explicit. That alone is no change of the offer. An enabled dependency is an exception to the row about another source (T-04-25), because only its record and its declaration change |
| It came in as a dependency, and its consent is gone | One: the form in the scope that has it. Several, of which none can run: the form of the first dependency |
| Its catalog cannot be read | Waits, and names the catalog |

One plugin that is left installs as a single one does. It gets a row for its download with Cancel, a message of its own, and its form when the offer changed.

## The journey

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| V5-journey | `app@tools` and `kit@extras` are in User, and the running Pi has no skill of them. The user checks `app`, searches for `kit` and checks it: `i install 2 (1 hidden)`. The form has two plugins, and `Selected plugins (2)` names both. One Enter: `✓ Installed 2 plugins.` with one reload notice. After `Ctrl+R` the same Pi has both skills. A new browser has no notice, no `i install` and no message | `lost hidden count` |

## Source audit

"Covered" means that a case or a unit test fails without the behavior. "Covered in Pi only" means that the prototype ends each operation at once, so it has nothing to compare (D-24). The rows of the inventory have their proofs in the table below this one.

| Source | ID | Required outcome | Status | Proof |
| --- | --- | --- | --- | --- |
| Goal | 1 | The offer of one plugin, also of one checked plugin, for the chosen scope. Info scrolls below a warning that stays. A blocked plugin says why | Covered | H1 to H8, J3, J9, U2 |
| Goal | 2 | Partial names what it omits and needs consent. Map model works. Three kinds of trouble read differently | Covered | H1, H3, H8, J2, J3, J6, U8, U11. The table in `install-outcome.test.ts` |
| Goal | 3 | The selection survives, `i` counts hidden plugins, and a look at the list keeps the options | Covered | Q1 to Q8, U5, V5 |
| Goal | 4 | The result names every plugin. Installed and unavailable ones lose their check. Retry leaves out what is installed | Covered. Failures of single plugins in Pi only | U1, U4, U7, U9, V1 to V4 |
| Goal | 5 | TUI-S87 has its scenario, and the rules for `Install` and the companion rows are gone | Covered | Q3 and Q4. "Rules of the comparison" |
| Requirement | PBL-01 | The offer inline, and an explanation when nothing can be installed | Covered, with one assumption | H1, H4, H6, H7, J1, J3, J9, U2, "Flagged assumptions" |
| Requirement | PBL-03 | Consent, Map model and distinct ends | Covered, with one assumption | H1, H3, H8, J2, J6 to J8, U8, U11, U14, "Flagged assumptions" |
| Requirement | PBL-04 | Selection, hidden count, and options that come back | Covered | Q1 to Q8, U5, U6, V5 |
| Requirement | PBL-05 | Every plugin accounted for, and a Retry of the rest | Covered. Failures, dependencies and stops in Pi only | U1 to U18, V1 to V5 |
| Decision | D-01 | Info inline, omissions first, and the offer of now for a second scope | Covered | H1, H6, U2. Unit in `info-rows.test.ts` |
| Decision | D-02 | Info scrolls, and the warning, the choices and the action stay, also at 60×20 | Covered | H4 |
| Decision | D-03 | The offer is read for each scope and compared before the install | Covered | H5, H7. Unit in `browse.test.ts`: "refuses the old confirmation after a change to …" |
| Decision | D-04 | An unavailable plugin shows its reason in place of the choices | Covered | J3, J9, and "An unavailable inspection replaces installation choices with Info" |
| Decision | D-05 | Two independent options, off at first, that become two flags | Covered | H1, H3, H5. Unit in `browse.test.ts`: "PBL-01: dispatches the options of the form in the order of the typed command" |
| Decision | D-06 | The first row with the marker. A missing consent changes nothing and offers no Retry | Covered | H1, H1-refused, U8. Unit in `install-form.test.ts` |
| Decision | D-07 | A remote plugin is downloaded, then decided. The form uses no network | Covered. The download itself in Pi only | J1 to J5. The log of the git host in J1 |
| Decision | D-08 | A consent from before the content was known does not count | Covered in Pi only | J6, U11 |
| Decision | D-09 | What Partial allows, what nothing rescues, and what is missing now | Covered | H1, H3, H8, J3. The table in `install-outcome.test.ts` |
| Decision | D-10 | Only a plugin that can be installed has a box, and the columns stay free | Covered | Q1. `selection.test.ts` has every status |
| Decision | D-11 | Space or a click on the box. The second click on a row opens it | Covered | Q1, Q2 |
| Decision | D-12 | A check survives search, filters, pages, tabs, refresh and other operations | Covered | Q3, Q7, Q8. A list that scrolls only in `plugin-browser.test.ts` |
| Decision | D-13 | `i install N` counts hidden plugins, and a marketplace has only its own | Covered | Q3, Q4, Q5, V5 |
| Decision | D-14 | A check ends with the install, with an unavailable plugin and with the last marketplace | Covered | U1, Q6, Q7, Q8. Q6 is weak, see "Weak proofs" |
| Decision | D-15 | The form of several, its first scope, and `Selected plugins` | Covered | U1, U3, U5, V5 |
| Decision | D-16 | One typed install for each plugin, in order. A failure stops no other | Covered. The failure in Pi only | U1, U4. Unit in `batch.test.ts` |
| Decision | D-17 | A plugin that came in as a dependency becomes explicit | Covered in Pi only | U12 |
| Decision | D-18 | Every plugin in the result, a few names, and the right mark | Covered. Failures in Pi only | U4, U7, U9, U10, U16. `batch.test.ts` has the mark for each mix |
| Decision | D-19 | The rest stays checked, and Retry repeats only the rest | Covered in Pi only | U4, U16, V1 to V3. V1 also on the pin |
| Decision | D-20 | The row of the work names the plugin and the count | Covered in Pi only | U15 |
| Decision | D-21 | Cancel acts between two plugins. One plugin has it only for its download | Covered in Pi only | U16, U18, J5 |
| Decision | D-22 | A closed browser finishes the running plugin and starts no other | Covered in Pi only | U17 |
| Decision | D-23 | The old rules are gone, and TUI-S87 ships | Covered | The self-test for the list of controls. Q3, Q4 |
| Decision | D-24 | This file says what only Pi can prove | Covered | "Pi only", "Where the two sides are not compared" and this table |
| After research | One checked plugin | The labels of the prototype with the inline offer | Covered | U2, Q4 |
| After research | Partial in a batch | Only for a plugin whose content was known | Covered in Pi only | U11 |
| After research | Second download | Without Partial new omissions are refused. With it the result names them | Covered in Pi only | J7, J8 |
| After research | Dependencies | The result names a dependency that lost parts | Covered in Pi only | U14 |
| After research | Staying | On the form, with its choices | Covered | H1, U8, V1 |
| After research | Retry | No Retry for a plugin that only needs Partial | Covered | U7, and U8 for a batch without an install. Unit in `plugin-browser.test.ts`: "PBL-05: a plugin that needs Partial does not count as one that is left" |
| After research | Choices | The scopes and configurations that every plugin permits | Covered | U3. `batch.test.ts` has the table |
| After research | Declared plugins | Retry shows for a plugin that is only declared | Covered in Pi only | V4 |
| After research | Comparison | A list of controls in place of phase numbers | Covered | The self-test "every control that Pi lacks has a rule, and every rule has its control" |
| After research | One checked remote plugin | It downloads as a single one does, with Cancel | Covered in Pi only | U18 |
| After research | An install into the other scope | It ends the check too | Covered | Q8, U2 |
| After research | An unread catalog | Its checks survive | Covered by unit tests alone | `selection.test.ts`, the table of a refresh |
| After research | A command without a known row | The plugin counts as failed and is named | Covered by unit tests alone | `install-outcome.test.ts` and `batch.test.ts` |
| Edge | PBL-04, precision | The count has each plugin once, names the hidden ones and is never zero | Covered | Q3, Q4, V5. `selection.test.ts` and `footer-hints.test.ts` |
| Edge | PBL-04, boundary | A narrow footer loses the search hint first and never the key | Covered | `footer-hints.test.ts` at each width. Q1 and Q3 at 60×20 |
| Edge | PBL-05, ordering | The installs run in the order of the list | Covered | U1, U5. `batch.test.ts` |
| Edge | PBL-05, empty | A form that loses its last plugin closes | Covered | U6. `plugin-browser.test.ts` |
| Edge | PBL-05, adjacency | A dependency that is also checked counts once | Covered in Pi only | U12 |
| Edge | PBL-01 | Not classified by the probe | Open | "Flagged assumptions" |
| Edge | PBL-03 | Not classified by the probe | Open | "Flagged assumptions" |

Earlier phases left three rows to this one. The hidden count of TUI-S79 is Q3 and Q4. A message with several commands, G7 of Phase 3, is U13. An unavailable plugin that leaves the selection, F9 of Phase 3, is Q6 and U9.

PBN-03 waits for the tab Pending in Phase 7, and PBN-07 for the Source field in Phase 6. Nothing here completes them.

## Inventory rows

The rows are those of [04-RESEARCH.md](04-RESEARCH.md), "Inventory of prototype behavior". The third column names the plan that shipped the row.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| O1 | The form of one plugin shows name, status, version, support and description inline | 04-02 | H1, H3 and every install form of the comparison |
| O2 | Omissions and `{options not set}` come first | 04-02 | H1 and H8. `info-rows.test.ts` has the order, also for an output style |
| O3 | A second scope shows the offered version and content | 04-02 | H6 |
| O4 | Page keys and wheel scroll Info. Arrows stay with the choices. The range shows only when needed | 04-02 | H4 and P18 |
| O5 | Warning, choices and action stay on screen at 60×20 | 04-02 | H4 at 60×20 |
| O6 | A change of the scope reads the offer again and keeps marker and options | 04-02 | H5 and H7, and "A scope change replaces the offer before confirmation" |
| O7 | An unavailable plugin shows its reason in place of the form | 04-02 | "An unavailable inspection replaces installation choices with Info", and `plugin-browser.test.ts` for an offer that turned unavailable after the command |
| O8 | `Install` and "Install shows what Partial will omit." on the page of a partial plugin. `Install` on the page of a remote one | 04-03 (the partial half in 04-02) | The partial half: H1 and D8. The remote half: J1, and D11 for a source that is no git repository |
| O9 | The form opens on Install, or on its first choice when Partial is needed | 04-02 | H1, H3 and `install-form.test.ts` |
| P1 | Partial and Map model are checkboxes, off at first, and become flags | 04-02 | H1, H3, H5 and `shown-command.test.ts` |
| P2 | Without consent nothing changes, and Info is at its top | 04-02 | H1, H1-refused and J7. `plugin-browser.test.ts` has the first line of Info |
| P3 | A partial install names what was omitted | 04-02 | H1 and H8 |
| P4 | Map model sets the model of the installed agent | 04-02 | H3 |
| P5 | A remote plugin is downloaded, read and then installed | 04-03 | J1, J2 and J3. `plugin-browser.test.ts` has the three calls in order, also for an install in Project from User |
| P6 | Cancel during the download, not during the install | 04-03 | J5. `plugin-browser.test.ts` has a stop and a closed browser at each moment before the install, and `Ctrl+X` without effect after the download |
| P7 | Consent from before the content was known does not count | 04-03 | J6, and J2 for the form without it |
| P8 | A failed download changes nothing | 04-03 | J4. "A failed fetch shows no credential of its source" has the same failure behind an address with a password |
| P9 | Requirements that are not met give a warning, not a refusal | 04-02 | H3 and "A successful install reports its missing agent companion" |
| C1 | Box and columns on Browse and in a catalog. Description indented by 6 | 04-04 | Q1 and Q2, and every list of the comparison. Its self-tests move a box, a mark and a description by the columns of a box |
| C2 | Only available, partial and remote rows have a box | 04-04 | Q1. `selection.test.ts` has every status |
| C3 | Space and a click on the box toggle | 04-04 | Q1 and Q2. `plugin-browser.test.ts` has a click in a list that scrolls, and a name that looks like a box |
| C4 | The selection survives search, filters, paging, tabs and refresh | 04-04 | Q3. `plugin-browser.test.ts` has a list that scrolls, and `selection.test.ts` a refresh with a catalog that cannot be read |
| C5 | `i` installs the selection, and starts a search without one | 04-04 | U1 and U2. `plugin-browser.test.ts` has the letter without a check, on other pages and in a field |
| C6 | The footer shows the count, and `(H hidden)` | 04-04 | Q1 and Q3 |
| C7 | A narrow footer drops the search hint, then the movement hint | 04-04 | `footer-hints.test.ts` for each width, and Q1 and Q3 at 60×20 |
| C8 | A search or filter without rows still shows the key | 04-05 | Q4. `footer-hints.test.ts` has each way back |
| C9 | A marketplace's page installs only its own plugins | 04-04 | Q5, and "the page of a marketplace installs only its own plugins" in `plugin-browser.test.ts` |
| C10 | An unavailable plugin or a lost marketplace ends a check | 04-05 | Q6, Q7 and Q8. `selection.test.ts` has the table of a refresh |
| C11 | Two rows of one name share a check and count once | 04-04 | `selection.test.ts` |
| B1 | A selection of one opens the form of one plugin | 04-04 | U2. `plugin-browser.test.ts` has the four ends of a remote one |
| B2 | The rows and the header `Install · N plugins` | 04-04 | U1 and U2 |
| B3 | The starting scope, and only scopes and configurations that all members permit | 04-04 | U3 and `batch.test.ts`, and U1 for the start in User |
| B4 | `Selected plugins` lists members, and each opens its page | 04-05 | U5. `install-form.test.ts` has the rows, and `plugin-browser.test.ts` a description that looks like a row |
| B5 | Coming back keeps options and marker | 04-05 | U5 |
| B6 | The form follows its members when the lists change | 04-05 | U6. `plugin-browser.test.ts` has a browser above that changes the lists |
| B7 | One typed install for each member, in the order of the list | 04-04 | U1. `batch.test.ts` has a run that waits for each install |
| B8 | A failure does not stop the others | 04-04 | `batch.test.ts` and `plugin-browser.test.ts`. U4 has one plugin of each outcome |
| B9 | A member that came in as a dependency becomes explicit | 04-06 | U12. `browse.test.ts` has a promoted plugin, one that needs Partial, and one whose marketplace changed |
| B10 | The work row counts members | 04-07 | U15. `batch.test.ts` has the count when a member needs Partial |
| B11 | Cancel and closing stop before the next member | 04-07 | U16 and U17. `plugin-browser.test.ts` has a click on Cancel, a stop after which nothing was installed, and a browser that opens during the run |
| X1 | `Installed N plugins`, with the scope when it differs | 04-04 | U1 and U2. `batch.test.ts` has the other places |
| X2 | Needs Partial beside installed ones keeps ✓ | 04-06 | U7. `batch.test.ts` has the mark for each mix |
| X3 | All need Partial: ⊘, the form stays | 04-06 | U8. `plugin-browser.test.ts` has each result for a user on the form, on another row and on another tab |
| X4 | Unavailable members are named and lose their check | 04-06 | U7 and U9 |
| X5 | Failed and not started members are named and stay checked | 04-07 | U4, U16 and V1 |
| X6 | Three names, then `and N more` | 04-06 | U10. `batch.test.ts` has one to five names |
| X7 | The message has one command and the causes for each member | 04-06 | U13 for the commands, and U4 for the causes. `plugin-browser.test.ts` has a batch of five outcomes and a cause with a password |
| X8 | One reload notice when any member needs it | 04-04 | U1 |
| Y1 | Retry repeats only failed and not started members | 04-07 | V2 and U17 |
| Y2 | It keeps scope, configuration, Map model and consent for each member | 04-07 | V2 for the first three. `batch.test.ts` has the consent for the same offer, for another version, and for a plugin that ran without it |
| Y3 | It never repeats one that is installed now, also by another Pi | 04-07 | V3. `retry.test.ts` has every state of a member |
| Y4 | It goes away when nothing is left | 04-07 | V1. `plugin-browser.test.ts` has a message that is open when another Pi installs the rest |
| Y5 | Its success ends the checks | 04-07 | V1 |

## Reviewed differences

One was new, and it ended with Phase 5 (05-05): the page of an installed plugin is the same on both sides at every size now, and the routes of H1 and H5 have their full length, see [05-CASES.md](../05-installed-plugin-management/05-CASES.md), "Longer routes". At the time of this record it was this. On the page of an installed plugin the pin also has `Update now` and `Reinstall`. On a small screen it then has no room for the page of a partially installed plugin and packs four facts into two rows. Pi has room for all four. At 120×40 both sides match: H1-partial with its result and its message, 17 of 17 screens, in `/var/tmp/pbt/pi-tui-compare-Ym4kIM`. The routes of H1 and H5 end before that page. The plan that ships the two actions can extend them.

PBL-03, case J6. With Partial on, the pin installs what it just downloaded, whatever it leaves out. Pi stops, shows the omissions and asks for one more `Install`. A consent must name what it covers, and before the download nobody knew it. The user keeps the box on, so the second `Install` is one key.

PBL-03, case U11. With Partial on, the pin installs every plugin of the batch, also one whose content nobody knew. Pi installs without `--partial` what was remote at the press, names it as needing Partial and keeps it checked. The reason is the one of J6: a consent must name what it covers.

Q6 fetches a plugin with a pinned source. When a fetch of any other source finds the plugin unavailable, the marker stays on `Fetch` in Pi, and on the pin it goes to `Info`. Pi keeps the marker on the row that the user chose (PBC-03).

PBL-01, cases J3 and J9. The message of an unavailable plugin has its reason and `Open plugin` in Pi. The pin has neither.

PBL-05, cases U4 and U16. The groups `Failed:` and `Not started:` exist only in Pi, because a batch of the pin runs as a whole.

PBL-05, case U22. The form of several plugins offers the scopes that every plugin permits, as 04-CONTEXT.md decided. The pin offers both scopes as soon as User has each marketplace by name. So the pin offers a scope whose catalog does not have one of the plugins, or where one of them is installed already. In both cases that plugin could only fail. When no scope fits all, Pi uses the rule of the pin, and the result names each plugin that did not fit (U24).

PBL-05, case U21. `Installed as a dependency:` exists only in Pi, because the pin has no batch that stops.

The page of an installed plugin does not name a left-out hook, because the installation record holds none (INFO-11). It names a left-out server.

The reviewed differences of [03-CASES.md](../03-fetch-messages-and-reload/03-CASES.md) still hold.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBL-01. The browser must never report a plugin as installed when its typed row says something else | `resultFor` in `handlers/plugin/browse.ts` is the only code that classifies the row of an install, through `installOutcome`. The table in `install-outcome.test.ts` has every status of `install.messaging.ts`. Case J9-broken |
| PBL-01. The browser must never say or suggest that a plugin is compatible while its content is unknown | `limitRows` in `info-rows.ts` says `Compatibility unknown until the source is fetched.` J1 has the form. In a batch a remote plugin has `◌` in `Selected plugins` |
| PBL-03. The browser must never install a plugin without a part that the form did not name as left out, unless the result names it | `confirmed` in `plugin-browser.ts` compares the whole offer before the command. The command judges the source again: without `--partial` it refuses new omissions (J7-moved), and with it `omissionNotes` in `handlers/plugin/browse.ts` names the reasons of its row (H1, H8, J8). Partial from before a download does not count (J6) |
| PBL-03. The browser must never check Partial by itself or remember it for another plugin | `noOptions` in `install-form.ts` is the start of every new form. Only a key or a click on the row, a new offer for the same open form, and the Retry of the same install carry a choice on |
| PBL-03. The browser must never count a consent that the user gave before the omissions were on screen | `installRemote` in `plugin-browser.ts` stops after the download when something is left out, with and without Partial (J2, J6). A checked plugin on its own does the same (U18) |
| PBL-03. The browser must never use the consent for one plugin of a batch for another whose content nobody knew | `planBatch` in `batch.ts` gives `--partial` to each member by its status at the press. U11 proves it on disk and in the shown commands, and fails when every member gets the option. A plugin that its source does not show gets none either (U24) |
| PBL-04. The browser must never install a checked plugin that the list hides without a count that names it before the user presses the key | `boxHint` in `plugin-browser.ts` takes the hint and the install from the same members. Q3, Q4 and V5 read `(H hidden)`, and `footer-hints.test.ts` keeps the key at each width. The count does not name the plugin. `Selected plugins` in the form does |
| PBL-05. The browser must never add an installation path of its own beside the typed command | `selectedHandler` in `handlers/plugin/browse.ts` gives each selection to the handler of its typed command. `runBatch` in `batch.ts` calls that path once for each plugin and writes no file |
| PBL-05. The browser must never install a plugin that the user cannot find in `Selected plugins` before the install starts | The rows of the list and the installs of `planBatch` come from the same members. U5 has three plugins, U6 a form that loses some, V5 one that a search hides, and `plugin-browser.test.ts` "the list has the order in which the plugins install" |
| PBL-05. The browser must never say that something was canceled or undone when it was installed, and must never stop an installation halfway | `batchText` in `batch.ts` names what was installed first and calls the rest `Not started`. `afterRun` first takes out what is installed by then (U21, U25). `Canceled.` stands only where nothing was installed. The signal is read between two plugins and reaches no command (T-04-24). U16 has a Cancel during a download that then ends as installed, and U17 a closed browser. Both fail when the signal reaches the command |
| PBO-05. A new attempt of a batch must never install what the user did not ask for, or with more consent | `remainingInstalls` in `retry.ts` takes only members of the message that failed or did not start. `repeatBatch` in `batch.ts` runs nothing from another source. `checkConsent` drops `--partial` for every plugin when what Partial leaves out changed for one, or nobody can compare it (V11). For the last plugin `isSameOffer` in `retry.ts` decides (V6), and `choicesOf` in `plugin-browser.ts` keeps its form in the chosen scope (V8, V9). The hash of the source also differs when only a hidden part changed (V7) |
| PBL-05. The browser must never let a plugin disappear from a result without a word about it | `memberLines` in `batch.ts` has a line for every kind of end but a plain install, and `batchText` names or counts every member. `plugin-browser.test.ts` has a batch of five outcomes |
| PBL-05. The documents must never promise an undo, or a Cancel that stops a running installation | README.md, README.es.md and CHANGELOG.md say that the current plugin finishes and no other one starts. A search for `undo`, `revert` and `roll back` in the section about the browser finds nothing |

## Flagged assumptions

The edge probe could not classify these two.

- PBL-01: the five statuses of today are all that an offer can have, and each has a form or a page that says what an install would do. Nothing proves it for a status that a later release adds.
- PBL-03: consent belongs to one plugin, one offer and one press of `Install`. Nothing proves what the typed command reads after its own check, so only the result can name an omission that came in that moment.

## Pi only

| Case | Why the pin cannot show it |
| --- | --- |
| J9-broken | The pin has no source that changes. Its text for an unavailable plugin is the one that Pi shows |
| H6-second | No fixture of the comparison has a newer offer beside an installed plugin |
| H7-offer | The pin keeps one offer for both scopes |
| H8-options | The pin has other words for an option without a value |
| J5-cancel | The pin has no download that runs |
| J6-consent | A reviewed difference. The pin installs at once |
| J7-moved, J8-named | The sources of the pin never move |
| Q7-removed | No marketplace of the pin leaves the scope |
| U4-fail | A failure of the pin ends the whole batch |
| U11-known | A reviewed difference. The pin installs both plugins at once |
| U12-dependency | The pin has no typed command that removes a plugin or prunes |
| U14-omits | The pin has no parts of a dependency |
| U15-progress, U16-cancel, U17-closed | The pin installs a batch at once. Nothing runs that shows progress, that Cancel could stop, or that goes on after the browser closed |
| U18-one | The pin has no download that runs |
| V2-rest | The pin fails or installs a batch as a whole, so it never has a rest |
| V3-other | The pin has no second process. In Pi it also holds the lock |
| V4-declared | The pin has no plugin that a file declares and nothing installed |
| U19-brought | The pin has no dependency from a second marketplace |
| U21-joined | The pin installs a batch at once, so nothing can stop it |
| U22-lacks | A reviewed difference. The pin offers both scopes |
| U23-scoped | The pin keeps one offer for both scopes |
| U24-nofit | A failure of the pin ends the whole batch |
| V6-more | The pin does not read a plugin again for `Retry` |
| V7-hidden | The pin has one text for each source, and no part of it is hidden |
| U25-late | The pin has no download that finds a part to leave out after another plugin |
| U26-held, U26-part | The pin has no download that finds a part to leave out before the next plugin |
| V8-user, V8-project, V9-user, V9-project, V10-parts, V12-off, V16-declared, V18-newer | The pin installs a batch at once, so no Cancel leaves its dependencies open |
| V11-option, V13-version, V17-needs | The pin does not read a plugin again for `Retry` |
| V14-open, V15-others | The pin has no download that finds a part to leave out |

## Where the two sides are not compared

| Cases | What the comparison shows instead |
| --- | --- |
| J9-broken | The page of a remote plugin, its fetch, and the form of its install, up to the last screen before the install |
| H1-partial, H5-scope | The form with both options, the refusal and its message. The shared scenarios compare the text of the result and of its message on both sides |
| H1-refused | The refusal. Only Pi counts the locks |
| H3-model | The same keys for a plugin without an agent. R11-agent compares the warning about the companion |
| H6-second | The form for the second scope, with the installed version |
| H7-offer | The form after a change of the scope, with one offer for both scopes |
| H8-options, D8 | The page of the plugin, before its form |
| J1-remote | The page and the form of the remote plugin, before the install. Z5-journey has the page of the installed plugin |
| J2-omits | The form after the download, the page behind it and its message, before the install |
| J3-unavailable | Info and the page of the plugin. On the pin the message has no reason and no `Open plugin` (04-01) |
| J5-cancel | The page and the form, before the download |
| J6-consent | The form with Partial on, before the download |
| J7-moved | The form of the fetched plugin with Map model on, before the install |
| J8-named | The form of the fetched plugin with Partial on, before the install |
| Q1-box | Browse with every status. The page of a marketplace with a fetch and an installed plugin packs its rows on the pin until Phase 6, see [05-CASES.md](../05-installed-plugin-management/05-CASES.md), "Longer routes". So the shared scenario alone shows its catalog. Q2 has the boxes of a catalog |
| Q3-keep | The search, the filters and the other tab, before `Disable plugin`. The marker goes to the first row before the filter, because an empty list keeps the place of the marker in Pi (PBC-03) |
| Q7-removed | The boxes on Browse and the page of the remote plugin, before its fetch |
| U4-fail, U11-known | The form with its choices, before the run |
| U12-dependency | The whole install of both plugins. The records and the two typed commands are only in the shared scenario |
| U14-omits | The form of `app` with Partial on, before the install |
| U15-progress, U16-cancel, U17-closed | The form of three plugins, before the run. U17 also closes the browser on the form and opens it again |
| U18-one | The form of the remote plugin, before the download |
| V2-rest | The form with Project, Local and Map model, before the run |
| V3-other | The whole failure and its message, before the second process |
| V4-declared | The failure and Retry of a plugin that nothing declares |
| U19-brought | The whole install of three plugins. Only Pi knows that one of them is a dependency |
| U24-nofit | The form with its choices, before the run |
| U21-joined | The form of both plugins, before the run |
| U22-lacks | The form with both plugins in User |
| U23-scoped | `Selected plugins` and the page behind its row in both scopes, with one offer for both |
| V6-more, V7-hidden, V11-option, V13-version, V17-needs | The failure and its message, before the change |
| U25-late, U26-held, U26-part, V8-user, V8-project, V9-user, V9-project, V10-parts, V12-off, V14-open, V15-others, V16-declared, V18-newer | The form with its choices, before the run |
| V5-journey | The whole journey up to the result. The reload, the skills and the next browser are only in Pi, because the pin has no other Pi to reload |
| D9-variables | Info. In the form the pin names the MCP implementation (PBC-04), so only the shared scenario compares its lines |

## Weak proofs

These proofs hold less than the others. A review must know them.

- IN-01 and the end of a stopped batch whose lists cannot be read have only unit tests. The terminal harness cannot change a record between the check and the command, or hold back the read after a stop.
- Q6-ends fails only when all three rules for its result are off. Each rule alone has unit tests.
- U9-none and U13-message passed before their plan, and no change of the code made them fail on purpose. They have only their recorded faults.
- No browser test has a source that is still `remote` after a successful download. Only the unit test of `afterDownload` in `install-form.test.ts` covers that row of the table.
- A plugin whose own install fails and that a later one brings in has only unit tests in this repository. `Retry` of such a plugin ran in Pi outside the suite, before this message named it as installed.
- In V9-user and V9-project the plugin has a version. V8-user and V8-project have one without a version, and there the result names none.
- The end of a batch while a read hangs has only unit tests. Info reads local files, and the terminal harness cannot hold such a read.
- The check of a dependency right before its command has only unit tests, because no other Pi can act between the two in the harness.
- The comparison of single installs at 60×20 covers only the plugin `app` with one kind of component. The page of a richer installed plugin packed its facts on the pin until Phase 5. H1-partial in [05-CASES.md](../05-installed-plugin-management/05-CASES.md) has the page of a partial plugin at every size now.

## Evidence

### The list of controls

Before the change, I1, X1-fetch and D6 failed at 60x20 in their first step: row 6, column 5 has `[` on the pin and the mark of the plugin in Pi. The self-test passed 43 of 44.

After it, all 222 cases match at their first size and at 60x20: 446 cells in four runs, `pi-tui-compare-{cCtQN2,Rrg4ff,6CbR1v,mTIaX4}` under `/var/tmp/pbt`. The self-test passes 46 of 46. `node scripts/tui-scenarios.mjs` passes 173 of 173 on the pin.

### The ends of an install

Before the change, J9-broken failed in Pi at the step with the result. The page of the plugin stood there with `⊘ A plugin operation has failed.  ● gits [project]   ⊘ app (unavailable) {malformed mcp}` and the clone note of the command.

After it, the case passes under both MCP implementations. With its fault it fails at that step, because `⊘ source missing` stands in the place of `⊘ malformed mcp`. The reports are in `/var/tmp/pbt/browser-selected.3GWMqd`. The route matches at 120x40 and 60x20 in `/var/tmp/pbt/pi-tui-compare-EcJKSh`. The ledger has 242 rows, 235 for pi-mcp-adapter and 7 for the built-in MCP. No row of another case changed.

### The final tree

At commit `4f7d52bae` all 223 cases match at their first size and at 60x20: 448 cells in four runs, `pi-tui-compare-{dguMTX,Fgm0Xt,t5Nbof,MnNIvx}` under `/var/tmp/pbt`.

### The form of one plugin

Before the change, H1-partial failed in Pi at the first page: it had `Info` alone, without `Install` and without `Install shows what Partial will omit.` H1-refused failed with one attempt to lock the scope when the refusal of the browser was taken out for a test. H1-partial still passed then, because the command refuses too and changes no file. H4-long found a fault of the browser: when the marker went back to the first choice, Info jumped to its first line.

After the change, all 244 cases pass under pi-mcp-adapter and 9 under the built-in MCP. With their faults, all of them fail at their named steps. The new rows of the form moved others, so every recorded fault ran again. The reports are in `/var/tmp/pbt/browser-cases.8HeQaX`. The ledger has 253 rows. 11 are new, and the others kept their assertion lines.

`node scripts/tui-scenarios.mjs` passes 178 of 178 on the pin. The self-test of the comparison passes 45 of 45.

H1-partial, H3-model, H4-long and H5-scope match in 16 folders each: 64 cells, `pi-tui-compare-{lcjtPs,RnMxgT,XREE16,ysALZa}` under `/var/tmp/pbt`. All 232 cases match at their first size and at 60x20: 464 cells, `pi-tui-compare-{alO4Py,CMbV21,F6VLu0,GTCjz4}`.

J7-moved ran again after one word of its scenario changed. Its reports are in `/var/tmp/pbt/browser-selected.Zotpvx`.

### Remote plugins

Before the change, J1-remote failed in Pi at the first page: it had `❯ Fetch` and `Info`, without `Install`. The log is `/var/tmp/pbt/0403-j1-red.log`. Two changes made the code wrong for a test. Without the check for a stop after the download, three unit tests failed (`0403-mut1.log`). Without the rule for a Partial from before the download, J6-consent failed at the files of both scopes (`0403-mut2.log`).

The comparison of J2-omits found a fault of the browser: the page behind the form still had what was read before the download. J7-moved had the same fault, and its scenario now looks at that page. The first repair lost a key now and then, because the end of the new read dropped the frame of the form. J2-omits and J6-consent failed from it once under the built-in MCP, in `/var/tmp/pbt/browser-cases.Omrn3A`. A unit test now presses a key in that moment.

After both repairs, all 251 cases pass under pi-mcp-adapter and 13 under the built-in MCP. With their faults, all of them fail at their named steps. The reports are in `/var/tmp/pbt/browser-cases.gAXMiB`. The ledger has 264 rows. 11 are new, and 13 have a new fingerprint with the same assertion.

`node scripts/tui-scenarios.mjs` passes 182 of 182 on the pin. The self-test of the comparison passes 44 of 44.

All 239 cases match at their first size and at 60x20, 478 cells. 476 of them are in `pi-tui-compare-{d0pzSS,RcCPJT,YOCx7A,7uVgeW}` under `/var/tmp/pbt`. X2-none failed there at both sizes, because its route opened the form of the install. With one more `Down` it matches in `pi-tui-compare-9ES0CX`. J1-remote to J4-fail match in 16 folders each: 64 cells, `pi-tui-compare-{b0711q,P2yAWK,qzbtis,i8x15P}`.

### The selection and the batch

Before the change, the five scenarios failed in Pi. Q1 had no box in any row, and in the others `Space` changed nothing, so the browser drew no new screen. The log is `/var/tmp/pbt/red-pi-0404.txt`.

Five changes made the code wrong for a test, and each failed. A check that only a missing box ends: five unit tests and U2-one. A second member that does not run: 20 unit tests and U1-two. A check that ends with an unread catalog: two unit tests. A member without an outcome: five. A failed member that stops the run: ten.

The comparison of U1-two found a fault. Pi had an empty row between the warning and the choices, and the pin has none in a form with checked plugins. A unit test now looks at that row.

After the changes, all 256 cases pass under pi-mcp-adapter and 13 under the built-in MCP. With their faults, all of them fail at their named steps. The reports are in `/var/tmp/pbt/browser-cases.eq5Hri`. The ledger has 269 rows. Five are new. Five have a new fingerprint, because their scenarios say `Space select` or have a name that is not cut any more. Six have a new line number for the same assertion.

`node scripts/tui-scenarios.mjs` passes 187 of 187 on the pin. The self-test of the comparison passes 41 of 41. No rule changes a box, its columns or `Space select` any more.

All 244 cases match at their first size and at 60x20: 488 cells, `pi-tui-compare-{3D8nKd,iRtm6I,vDGqZe,1coe9e}` under `/var/tmp/pbt`. After that run the route of G13-market got one more step, the catalog where the boxes begin. It matches at both sizes in `pi-tui-compare-8yIHEE`. The five new cases match in 16 folders each: 80 cells, `pi-tui-compare-{0VPIVE,CxvJK4,32hWZo,Z0vwbz}`.

### The page of the selected plugins and the end of a check

Before the change, U2, U3, U5, U6 and U1 failed in Pi, because no form had the row `Selected plugins`. The log is `/var/tmp/pbt/red-pi-0405-1.txt`. Of Q4 to Q8 only Q8 failed: the result said `Installed app.` without the scope, although the list that led to the form showed only User (`red-pi-0405-2.txt`). Q4 to Q7 already held through the rules of 04-04.

So each of these cases also ran against changed code, and each failed. Q4 without the key in the hint of an empty list, Q5 when `i` takes every checked plugin, Q7 when a refresh keeps every check, Q8 when only the missing box ends a check, and again when its result does not name the scope. U3 fails when the form offers User, and U6 when the form keeps the plugins it opened with. Q6 is weaker than that. Three rules cover its result: the read that finds the plugin unavailable ends the check, the refresh ends it too, and an unavailable plugin is no member. Q6 fails only when all three are off. Without the first one three unit tests of TUI-S84 fail, and without the second one five.

Q8 found a fault of the browser. A batch of two plugins of one User marketplace into Project installed the first and refused the second with `The marketplace changed.`, because the first install had taken the marketplace along.

After the changes, all 264 cases pass under pi-mcp-adapter and 14 under the built-in MCP. With their faults, all of them fail at their named steps. The reports are in `/var/tmp/pbt/browser-cases.Z4Lo0P`. The ledger has 278 rows. Nine are new, and U1-two and U2-one have a new fingerprint, because their forms have one more row.

`node scripts/tui-scenarios.mjs` passes 194 of 194 on the pin. The self-test of the comparison passes 41 of 41.

All 252 cases match at their first size and at 60x20, in `pi-tui-compare-{AdQSj9,FQtpTQ,FYe62D,TRbCLe}` under `/var/tmp/pbt`: 504 cells, and the second run of K10-refuse at both sizes. Seven new cases and U2-one match in 16 folders each: 128 cells, `pi-tui-compare-{4oCtFd,8LnNpm,aABlt5,XWJNOG}`, and Q7-removed in 16: `pi-tui-compare-{fs5fmV,gjFkEA,nGNacL,xUetXc}`. U2-one shows its form at every size now.

### What a batch reports, consent and dependencies

Before the change, U8 and U10 failed in Pi, because the form closed. The log is `/var/tmp/pbt/0406/red1.txt`. U7, U9, U13 and U18 held already through the rules of 04-04 and 04-05.

So each case also ran against changed code, and each failed. The logs are `/var/tmp/pbt/0406/mut-*.txt`. U8 when the form closes, and again when only a marketplace that came to another scope is known to the check. U7 when a group is missing. U4 when the run stops after the first failure. U18 when the download runs inside the typed install. U12 when an installed dependency is refused. U11 when every member gets `--partial`. U14 when the dependency is named without its omissions.

U8 found a fault of the browser. After a change to Local, the first install declared the marketplace there, and the second was refused with `The marketplace changed.` A batch into Local could install only one plugin of a marketplace.

After the changes, all 274 cases pass under pi-mcp-adapter and 19 under the built-in MCP. With their faults, all of them fail at their named steps. The reports are in `/var/tmp/pbt/browser-cases.JfBSpp`. The ledger has 293 rows. Fifteen are new, and no other row changed. The fault `lost names` is new. `wrong reason` and `forged action` also know the result of a batch and its message.

`node scripts/tui-scenarios.mjs` passes 199 of 199 on the pin. The self-test of the comparison passes 41 of 41. No rule was added to the comparison.

All 262 cases match at their first size and at 60x20, in `pi-tui-compare-{VwK0Ba,rHKSiN,AD98c2,BI54uh,oHLpWH,XIaPWj,bPxZFs,SxmAAA}` under `/var/tmp/pbt`: 524 cells, and the second run of K10-refuse at both sizes. U7, U8, U9, U10, U12 and U13 match in 16 folders each: 96 cells, `pi-tui-compare-{2qvO5t,7391FT,DPrSBg,ggnuV2,Ub5Vn0,ukpk5R,YL5nR3}`.

### Progress, Cancel and Retry of a batch

Before the change, U15, U16 and U17 failed in Pi at their first `Enter`, because the row said no count and had no Cancel (`/var/tmp/pbt/0407/red1.txt`). V1, V2 and V3 failed at the result, which did not point to Messages, and V4 because its message had no `Retry` (`red2.txt`).

Each rule also ran without its code, and a case failed each time. The logs are `/var/tmp/pbt/0407/mut-*.txt`. U16 and U17 when the run does not read the signal, and again when the signal reaches the command. U17 when a closed browser does not stop the run. V3 when `Retry` repeats every member. V2 when `Retry` drops the scope, the configuration or Map model.

Two attempts of a batch ran in Pi outside the suite (`/var/tmp/pbt/0407/adhoc.feature`). In the first, one of three plugins of a User marketplace was installed into Project, once with Base and once with Local, and `Retry` installed the other two. In the second, a plugin came in as a dependency after its own install had failed, and `Retry` made it explicit.

With their faults, the seven cases fail at their named steps, and U4-fail does under both MCP implementations. It ran again because its message now has `Retry`. The reports are in `/var/tmp/pbt/browser-selected.yyOQhY`. U16 also fails with `lost cancel` (`/var/tmp/pbt/0407/lostcancel.txt`). Without a fault all 281 cases pass under pi-mcp-adapter and 19 under the built-in MCP. The ledger has 300 rows. Seven are new, and only the two of U4-fail changed. The fault `started member` is new.

`node scripts/tui-scenarios.mjs` passes 200 of 200 on the pin. The self-test of the comparison passes 41 of 41. No rule was added to the comparison, and `leaveFailure` got narrower: it no longer leaves the form of a batch.

All 269 cases match at their first size and at 60x20, in `pi-tui-compare-{uiFMBW,e77RZL,A6KrUx,ek4cgw,qNhlRZ,963jYk,I2jTZv,Vj3Nw5}` under `/var/tmp/pbt`: 538 cells, and the second run of K10-refuse at both sizes. V1-again matches in 16 folders, `pi-tui-compare-{MWXJAR,R12nOV,Qg0I9G,lPkSTn}`.

## The fixes of the review

[04-REVIEW-FIX.md](04-REVIEW-FIX.md) has the nine findings with their commits and checks. They added eight cases: U19-brought, U20-quick, U21-joined, U22-lacks, U23-scoped, U24-nofit, V6-more and V7-hidden. Only U20-quick also runs on the pin. The fault `wrong reason` got two more pairs of texts, and `kept dependency` is a new fault. No rule of the comparison changed.

The totals after them were 278 cases with 4,458 folders, 202 shared scenarios, 290 scenarios under pi-mcp-adapter, and 309 rows in the ledger. The final evidence below includes these fixes.

[04-REVIEW-FIX-2.md](04-REVIEW-FIX-2.md) has the five findings of the second review. They added six cases: U25-late, V8-user, V8-project, V9-scope, V10-parts and V11-option. All run only in Pi. U21-joined got shorter, because `Retry` no longer asks. The fault `false success` is new. No rule of the comparison changed.

The new totals are 284 cases with 4,554 folders, 202 shared scenarios, 296 scenarios under pi-mcp-adapter, and 315 rows in the ledger. The final evidence below includes these fixes.

[04-REVIEW-FIX-3.md](04-REVIEW-FIX-3.md) has the five findings of the third review and three points of the security audit. V9-user and V9-project replace V9-scope, whose changed dependency lives on in V12-off. New are also U26-held, V13-version, V14-open, V15-others and V16-declared. All run only in Pi. In U25-late the names changed, so that the plugin that brings the other one in runs first. The fault `newer version` is new, and `lost names` also takes away `Needs Partial: …`. No step file and no rule of the comparison changed.

The new totals are 291 cases with 4,666 folders, 202 shared scenarios, 303 scenarios under pi-mcp-adapter, and 322 rows in the ledger. The final evidence below includes these fixes.

[04-REVIEW-FIX-4.md](04-REVIEW-FIX-4.md) has the two findings of the fourth review and the gaps A, B, C, N4 and N5 of the security audit. New are U26-part, V17-needs and V18-newer. All run only in Pi. In U25-late the text of the result changed. `info.feature` has a new scenario for the typed `info`. No fault, no step file and no rule of the comparison changed.

The new totals are 294 cases with 4,714 folders, 202 shared scenarios, 306 scenarios under pi-mcp-adapter, and 325 rows in the ledger. The final evidence below includes these fixes.

[04-REVIEW-FIX-5.md](04-REVIEW-FIX-5.md) has the two findings of the fifth review. A unit test proves the fix. No case, scenario or fault changed, so the totals stay.

## Final evidence

All runs used revision `ce78b157015a8a280ebb2c65369449f9056f7018` with Node v26.15.1 on Linux, on 2026-12-26. It has the fixes of all five reviews. No tracked file changed between the first run and the last one. The commits after it change only planning files.

| Check | Result |
| --- | --- |
| `tui-reference.mjs --probe` | Exit code 0, 33 seconds |
| `tui-scenarios.mjs` | 202 of 202 shared scenarios on the pin, 7 seconds |
| `tui-compare.mjs --self-test` | 41 of 41, 63 seconds |
| `npm run test:tui` | 2 of 2, dark and light, 17 seconds |
| `tui-compare.mjs`, every folder of `--all` in six parts | 4,714 of 4,714 folders, 57,361 of 57,361 steps, none missing, none twice, none failed. 2,216 seconds |
| Cucumber with faults | adapter 306 of 306 and builtin 19 of 19 fail with an assertion at their named step |
| Cucumber without faults | adapter 306 of 306 scenarios and 7,402 steps, builtin 19 of 19 and 421 steps |
| `tui-browser-cases.mjs --audit-cases`, with and without the reports | adapter 306, builtin 19 |
| `tui-browser-cases.mjs --test-audit` | Exit code 0 |
| Ledger | 325 rows. The replay of the reports is equal to it, so no row changed |
| Every part of `npm run check` | Exit code 0: static checks, unpaired and integration tests, direct coverage, and Cucumber with adapter 3,803 of 3,803 and builtin 291 of 291 scenarios |

Four Cucumber streams: `/var/tmp/pbt/browser-cases.XsFDUu`

Parts of the comparison: `/var/tmp/pbt/pi-tui-compare-QZqOB7`, `-9g1B0W`, `-ZCqmar`, `-91awor`, `-Y2jT84` and `-vlBDTT`. The logs of the other checks are in `/var/tmp/pbt/04-final` and `/var/tmp/pbt/check-04-full`.

The comparison has 294 cases. 290 of them run in 16 folders: the first size, and 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and monochrome. K4-59x19, K4-59x20-Exit, K4-60x19-Interrupt and L6 bring their own small terminal and run in 15. No case had to run again.

I searched the reports for `password`, `token=`, a URL with a password, the shapes of provider tokens and the real home folder. `token=` stands there masked or with invented values of the fixtures, and the only URL with a password is `alice:demo@example.test` from a fixture. No path of the home folder outside this checkout was found. Paths of this checkout stand in the reports, as in Phase 3. The user accepted that on 2026-12-25 for local reports, and this file relies on that decision. The reports are not committed.

An earlier full run on `5423138e7`, before the review fixes, passed too. [04-08-SUMMARY.md](04-08-SUMMARY.md) names its folders. This run replaces it, and its comparison folders were deleted.
