# Phase 6 browser cases and evidence contract

This file records the cases of Bootstrap and of the commands that add, update, switch and remove a marketplace. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [06-CONTEXT.md](06-CONTEXT.md). What a new case needs is in [05-CASES.md](../05-installed-plugin-management/05-CASES.md) and in the execution contract of [06-01-PLAN.md](06-01-PLAN.md).

The letters are those of the inventory: BS for Bootstrap, AD for Add, MU for Update, AU for Autoupdate, RM for Remove, and MV for the page of a marketplace.

## Production feature files

| Feature | Cases |
| --- | --- |
| [bootstrap.feature](../../../features/plugin/tui/bootstrap.feature) | BS1, BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed, BS3, BS3-project, BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| [add-marketplace.feature](../../../features/plugin/tui/add-marketplace.feature) | AD1, AD2-cut, AD2-long, AD3, AD4-paste, AD4-text, AD5, AD6, AD6-retry, AD7-scope, AD7-search, AD8-same, AD8-local, AD9, AD10, AD11, AD12-blank, AD12-quote, AD12-home, AD12-dash, AD12-message, AD12-needed, AD12-closed, AD12-left, AD8-repair, AD8-folder |
| [marketplace.feature](../../../features/plugin/tui/marketplace.feature) | MV1-value, MV1, MV1-none, MV3, MV4, MV4-hidden, MJ1 |
| [remove-marketplace.feature](../../../features/plugin/tui/remove-marketplace.feature) | RM1, RM1-data, RM2, RM3, RM4, RM5-warns, RM5-refused, RM6, RM6-config, RM7-refused, RM7-goes, RM8, RM8-twin, RM8-left, RM9, RM10, RM10-closed, RM10-part, RM4-neither |
| [marketplace-autoupdate.feature](../../../features/plugin/tui/marketplace-autoupdate.feature) | AU1, AU1-left, AU2, AU3-now, AU3-already, AU4-scope, AU4-local, AU5, AU5-empty, AU6, AU6-partial, AU6-replaced, AU4-base, AU3-refresh |
| [browse.feature](../../../features/plugin/tui/browse.feature) | E1, changed twice: Bootstrap, then the sentence that names both commands |
| [filters.feature](../../../features/plugin/tui/filters.feature), [pointer.feature](../../../features/plugin/tui/pointer.feature), [terminal.feature](../../../features/plugin/tui/terminal.feature) | 18 changed steps: the controls end with `Bootstrap ^B` |
| bootstrap, browse, filters, [fetch](../../../features/plugin/tui/fetch.feature) and [install-results](../../../features/plugin/tui/install-results.feature) | Changed by `Add marketplace ^N`: BS1, BS2-markets, BS3, BS3-project, E1, F1, F21, R15-gone, X16-gone. Marketplaces has the new control before Bootstrap, and an empty browser names it |
| [update-marketplace.feature](../../../features/plugin/tui/update-marketplace.feature) | MU1, MU2, MU3-all, MU3-user, MU4, MU4-kept, MU4-closed, MU5-moved, MU5-held, MU5-closed, MU5-replaced, MU5-refused, MU6, MU7 |
| Marketplace pages and controls | The page gains Update marketplace after Browse plugins or Info. The tab gains Actions between Add marketplace and Bootstrap while it has records. Empty catalogs and Browse explain how to update |

MJ1 starts with neither scope configured. Its comparison covers Bootstrap, correcting a missing folder, and installation. The fixture arms the missing-folder failure after Bootstrap succeeds. In Pi the same terminal then updates the plugin, reloads, calls its echo tool, removes both marketplaces and reloads again. The live registry and the adapter's list prove the server is gone. The project configuration and installation record stay untouched.

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. The entry `marketplace actions` of Phase 4 is split into three. The entries `bootstrap` and `add marketplace` ended when their controls were in Pi.

| Entry | What it hides | Ends with |
| --- | --- | --- |
| `bootstrap` | `Bootstrap ^B` with its key on Browse and Marketplaces | 06-01. The entry has ended |
| `add marketplace` | `Add marketplace ^N` with its key on Marketplaces, and the guidance of an empty browser that names it | 06-02. The entry has ended |
| `marketplace actions` | Remove marketplace | 06-06. The entry has ended |

The last hidden key was Actions on Marketplaces. All controls above lists now use the pin's own keys, and empty lists show its guidance.

## Reviewed differences

`seed` and its helpers in `scripts/tui-reference.mjs` give the pin words that only Pi has. The words come from the plans, never from the output of Pi.

| Words | What the tool does | Reason |
| --- | --- | --- |
| A later catalog and its update result | `publishNext` publishes the fixture's `next` catalog. `seedResult` gives those offers to the pin on update and supplies changed and current groups | The pin reads no catalog and assumes every update changes something |
| Counts for a name in both scopes | When each offer has a scope, the pin counter receives only offers in the scope it counts | Browse needs separate offers for each record. The prototype groups all offers by name |
| `https://github.com/anthropics/claude-plugins-official` as the source of the official marketplace | `addressOfficial` wraps `notify`, and `sourceOf` gives it to a fixture. The pin shows the short name `anthropics/claude-plugins-official` | Pi shows the address of a source everywhere, and the typed `marketplace list` does too |
| Autoupdate in Info and the deciding configuration on both pages | `seed` reads `autoLayers`. `nameAutoupdate` adds the field to Info and appends `(set in Base)`, `(set in Local)` or `(default)` when both files declare the record. The pin still computes the action, result and layout | The prototype shows the value only on the marketplace page and omits its origin. Pi shows which configuration decides the value |
| Additional Base writes under All | `describeBaseWrites` takes the count from the pin and the overrides from the fixture. Only the note changes. | The prototype counts effective changes and writes overridden Base settings too. Pi discloses the additional writes before submission. |
| No message for `Enter a marketplace source.` | `askForSource` wraps `notify` and takes the message away again. The pin counts the question as a result, so its tab says `Messages (1)` | The question belongs to no operation. Pi says it as it says `Nothing left to retry.`, which is no message either |
| The plugins of a marketplace that Add declares | The field `published` of a fixture names folders with a marketplace that no scope has. `offerPublished` gives the pin their plugins when it adds the record, and `setup` writes the folders | The pin knows no plugin of a new marketplace. What a folder offers is a fact of the fixture |
| `source missing` for a folder that does not exist | The failure of a fixture has the field `isMistyped`. The pin fails as told, and `obstruct` does nothing in Pi | The typed folder alone makes the command fail |
| A refusal names the source already recorded for that name | `seedResult` uses the fixture's original source in the refusal | Another source can have the same name, even when it spells the same folder differently. The typed add refuses it. The user can compare the two sources. The recorded source is masked |
| `(declared in Base)`, `(declared in Local)`, `(unused dependency)`, `Uninstalled …` | `wordRemoval` uses the pin's own removal plan and the fixture's automatic installations | The pin omits the reasons and individual uninstalls. Its blanket statements about retention and disabling on load do not apply in Pi |
| The catalog after a second declaration or re-add | `offerPublished` supplies the shared offers in RM8-twin and offers them again in RM8 | The pin has no shared folder |
| The missing source after a successful Bootstrap | `seedFailure` arms the refusal on the first successful Bootstrap notice in MJ1 | A failure on the first operation would fail Bootstrap instead of Add |

Only Pi can report a repaired download, a waiting dependency installed or refused, a missing declaration, an unreadable catalog and its reason, and actual lock or host failures. Its update reports changed, current, failed, kept or disappeared records, plus plugin versions, omissions, holds, new dependencies and failures. A switch names a failure in one scope. Its removal question and result explain blocked choices, retained dependencies, uninstalled and failed plugins, kept workflows, holders, the effect of apply and any unreadable dependencies. These results appear in the cases below. They have no general text substitution in the driver.

The page of Bootstrap and the form of Add stay open on both sides after a failure, so `leaveAfterFailure` and the driver leave them alone, like the form of an installation.

## The ends of Bootstrap

`bootstrapEnd` in `edge/browser/market-outcome.ts` reads the saved fact and the status and reasons of the row. Both Bootstrap and Add report the saved change before any dependency result.

| Typed row | Kind | What the browser says | Retry |
| --- | --- | --- | --- |
| `(added)` | ✓ | `Added marketplace claude-plugins-official.` | None |
| Another declaration | ✓ | `Declared marketplace claude-plugins-official in Base.` | None |
| Repaired download | ✓ | `Marketplace claude-plugins-official was already added. Downloaded it again.` | None |
| `(skipped) {already added}` | ✓ | `Marketplace claude-plugins-official is already added.` | None |
| `(failed) {reason}` | ⊘, the page stays | `Bootstrap failed: ` and the reasons. The message has the causes | While no scope has the marketplace |
| No row of a marketplace, such as the refusal of a gate | ⊘, the page stays | The first line of the answer. The rest are causes | The same |
| The handler throws | ⊘ | `Command failed unexpectedly.` | The same |

The row of the work says `Adding claude-plugins-official…`. A second action is refused with `Still adding claude-plugins-official. Wait for it to finish.` The command has no point where it could stop, so `Ctrl+X` does nothing. The note of the typed command about the transport of the clone is not in the message.

After a success that started on Marketplaces the new record has the marker (TUI-S104). The search goes only when it hides the record, and so does the scope. On Browse both stay, and the first row has the marker. A result that comes after the user left the page moves nothing.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| BS1 | Browse and Marketplaces have `❯ Bootstrap ^B` without any marketplace, and `Down` does nothing. The page says what it downloads and into which scope. The git host receives no request | `unexpected request` |
| BS2-browse | Two times Enter adds the marketplace, and Browse shows `frontend-design` and no Bootstrap. Base of User declares it, no other configuration file exists, and no reload is due | `lost result` |
| BS2-markets | `tools` is in Project. With the search `to` and the scope Project, the new record shows with the marker, the search is empty and the scope is All | `lost focus` |
| BS2-failed | Another process holds the lock of User. The page stays with the reason. Retry of the message adds the marketplace later, and the old message then has no Retry | `wrong reason` |
| BS2-left (only Pi) | The user left the page and searches when the answer comes. The search, its caret and the only row stay, and the result shows. Messages has it | `submitted paste` |
| BS2-closed (only Pi) | The browser closes while the host holds its answer. Nothing is written until then. The next browser has the plugins and one message, and shows no notice | `lost result` |
| BS3 | `tools` is in User. The control is the last one on Browse and Marketplaces, and absent on Installed and Messages. Its key works in the open search field, and the search stays. No request | `lost control` |
| BS3-project | Project has the official marketplace. Neither tab has the control, and the key does nothing | `needless control` |
| BS4-action (only Pi) | Another terminal adds the official marketplace during Bootstrap. Enter finds it and makes no further request or change | `lost result` |
| BS4-retry (only Pi) | Another terminal adds it while Retry is open. Retry finds it without another command | `lost result` |
| BS4-local (only Pi) | Bootstrap leaves a marketplace added in User Local alone. Enter must leave Base absent, keep both scopes unchanged and show the already-added notice without a request or reload. Messages explains why typing Bootstrap can change Base | `skipped bootstrap command` |
| BS4-project (only Pi) | Bootstrap leaves a marketplace added in Project alone. The refreshed list shows only the Project offer. Messages explains that typed Bootstrap targets User Base | `skipped bootstrap command` |
| BS4-retry-project (only Pi) | Retry of Bootstrap leaves a marketplace added in Project alone. The old message offers only Dismiss, and Browse shows the Project offer | `lost result` |
| MV1-value | `tools` is in Base and Local of User, and only Base says on. The page says `Autoupdate:  on (set in Base)` | `wrong value` |
| E1 | The empty browser has the control above its two rows of text | `lost row` |

BS2-left and BS2-closed run only in Pi, because an operation of the pin ends at once. Their routes go on after the end of the operation, and there both sides are compared. BS4 needs a second terminal that can write either scope. The pin has no shared store.

Before the fix, BS4-local found a new 142-byte User Base file after Enter. The owner test saw `declared` instead of `unchanged`. The browser now asks Add to check the official name under the User lock. Typed Bootstrap can still declare it in Base (LAYER-01). The scenario checks the notice at step 15 and confirms that Bootstrap disappears.

BS4-project caught one connection and three requests after confirmation. BS4-retry-project already passed because Retry refreshes the list. Each scenario checks that both configuration files and the installation record in each scope stay byte-for-byte identical or absent. The scenarios check the notice at steps 15 and 18 respectively. The `lost result` fault removes the notice in BS4-retry-project. Clean runs require it, a fresh list and no reload.

BS4-local and BS4-project also open Messages. Both first failed at step 19 because the list showed `/claude:plugin bootstrap` after a skip. The `skipped bootstrap command` fault restores that line and fails the same assertion. All 23 steps in each clean run passed. The list and detail both say `Bootstrap skipped it. Typed Bootstrap targets User Base.` The adapter reports are in `/var/tmp/pbt/cr21/proof/`.

In `browse-market.test.ts`, `Project arrives under the User lock` starts with an eligible Retry, acquires the real User lock and saves the Project record before the command reads it. Before the fix the command returned no saved fact. It now reports one skipped row and an unchanged fact. The Project read takes no lock, creates no store, and a read error stops the add. Typed Bootstrap still adds to User when only Project has the record.

## The ends of Add

`addEnd` reads the same saved fact. A missing download takes precedence over a missing declaration. The typed command still prints `(added)` for each change.

| Typed row | Kind | What the browser says | Retry |
| --- | --- | --- | --- |
| `(added)` | ✓ | `Added marketplace tools.`, and with a record of that name in the other scope `Added marketplace tools in User scope.` | None |
| `(skipped) {already added}` | ✓ | `Marketplace tools is already added in User scope.` | None |
| Another declaration | ✓ | `Declared marketplace tools in Local.` or `… in Base.` With the name in the other scope the ending is `in Local of User scope.` | None |
| Repaired download | ✓ | `Marketplace tools was already added. Downloaded it again.` | None |
| `(failed) {duplicate name}` with a record | ⊘, the form stays | `Another marketplace named tools is added in User scope, from ../home/marketplaces/tools.` | None |
| The same with a declaration alone | ⊘, the form stays | `Another marketplace named tools is declared in User scope.` | None |
| `(failed) {unsupported source}` | ⊘, the form stays | `Add marketplace failed: unsupported source.` | None |
| Dependencies installed | ✓ | Append `Also installed: lib@tools.` and the same omission notes as Install. Reload is due | None |
| A dependency failed | ⊘, the marketplace stays added | Append `Could not install: lib@tools.` The causes are in Messages. Apply or update can try again | None |
| `(failed)` with any other reason | ⊘, the form stays | The same | While the chosen configuration of that scope does not declare the source |
| No row of a marketplace, or the handler throws | ⊘, the form stays | As for Bootstrap | The same |

A record counts as the source when its hash is the same, whatever its name is. A source that only the other configuration of the scope declares keeps Retry. The row of the work is `Adding ../home/marketplaces/tools…`. The row, the message and the shown command hide a password or a token.

Each dependency list names three plugins at most, followed by `and N more`. The same rules apply to Bootstrap. After a fresh read finds the requested source in the chosen configuration and any required download is present, Retry reports the marketplace is already added in that scope. For Bootstrap any scope suffices and the result omits the scope. Neither runs a second command.

Retry opens the form with the source and the choices of the first attempt and runs at once. A success leads to the list of messages, and a new failure keeps the form.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| AD1 | `tools` is added to Base of User from its folder. The marker is on its record, Browse shows its plugin, and the message has the command | `lost focus` |
| AD2-cut | The search `beta`, cut there, comes back in Source. `Alt+Y` replaces the part of a path that was cut later | `lost cut` |
| AD2-long | At 60 columns a path with wide characters scrolls with its caret, and shows its start without one | `wrong caret` |
| AD3 | `Alt+Delete` cuts to the end, `Ctrl+Shift+Home` does nothing, `Alt+Home` goes to the start, and `Ctrl+Delete` takes one character | `wrong caret` |
| AD4-paste | A pasted line ending runs nothing, and two pasted lines change nothing. The configuration file does not exist until Enter | `submitted paste` |
| AD4-text | `/`, `?`, `i` and a blank are text. Escape leaves the form at once, and the next form is empty, with User and Base | `unwanted text` |
| AD5 | An empty source and one of blanks are asked for, with the caret in Source. A blank keeps the question and a letter ends it. No message and no configuration file | `lost result` |
| AD6 | A folder that does not exist: the text stays with the caret behind it. Corrected, it is added, and only `tools` is declared | `wrong caret` |
| AD6-retry | Another process holds the lock of Project. Retry adds the source to Local of Project later, and the old message then has no Retry | `lost retry` |
| AD7-scope | Marketplaces shows Project. After an Add to User it shows All, with the marker on `tools` | `lost row` |
| AD7-search | The search `beta` hides `tools`, so it goes. The search `too` shows `tooling`, so it stays | `lost row` |
| AD8-same | Same source, scope and configuration. The result says already added, and the file keeps its bytes | `lost result` |
| AD8-local | Local gains the declaration and Base keeps its bytes | `lost result` |
| AD9 | A different source under the same name leaves the form open and names the first source. Only Dismiss is offered | `lost result` |
| AD10 | The new User record has the marker under Project. The result names User and the filter stays | `lost focus` |
| AD11 (only Pi) | A refusal and a successful Retry show no password, user name or query value outside Source in any terminal output. The pin has no live git host. The comparison uses a local repository | `leaked source` |
| AD12-blank, AD12-quote, AD12-home (only Pi) | The config keeps the source without outer blanks. Replaying the message command says already added. The pin has no typed command parser | `lost row` |
| AD12-dash (only Pi) | `--local` is an unsupported source. Neither file changes. The pin accepts any source | `parsed option` |
| AD12-message (only Pi) | Messages identifies an Add source that needs the form. The pin lacks Pi's typed parser, so the comparison ends after editing Source | `option as source` |
| AD12-needed (only Pi) | Add installs and names `lib@tools` and asks for reload. The pin has no pending dependencies | `lost result` |
| AD12-closed (only Pi) | The next browser has the dependency in Messages and asks for reload. The pin cannot hold a git response across a close | `lost notice` |
| AD12-left (only Pi) | The new form keeps its text, caret and choices when the answer arrives. The pin completes Add immediately | `lost focus` |

Before the fix, AD12-message failed at step 10. The Messages list offered `/claude:plugin marketplace add --local --scope user`. The form kept `--local` editable after refusing it as an unsupported source. The typed command in the same terminal treated it as an option and reported `Missing required argument.` Neither configuration file changed.

The `option as source` fault put that command back in the list and failed the same assertion. All 19 steps passed without the fault. Both the list and the message page said `Source starts with --. Use the Add marketplace form.` The adapter reports are in `/var/tmp/pbt/0610/proof/`.

## Marketplace updates

The operation writes through the typed marketplace handler. An update of both scopes holds one scope lock at a time. A retry sends a named command to each remaining failed source in order. Closing the browser leaves the operation running. Only a plugin change can request a reload.

| Case | What the scenario checks | Fault |
| --- | --- | --- |
| MU1 | Updating tools keeps the marker. The second update reports no change. The message opens the marketplace | `lost row` |
| MU2 | A replacement catalog renews the count and offers. Pi also drops the check of a vanished plugin | `lost row` |
| MU3-all | Actions opens on Update marketplaces. All updates both records named tools and leaves beta current | `lost result` |
| MU3-user | User updates only that record. Pi also checks the message command and the bytes of Project | `lost result` |
| MU4 (only Pi) | A git host returns 500. The other update succeeds. Retry names only the failed record and succeeds | `lost result` |
| MU4-kept (only Pi) | A broken connection leaves the old download in place. The message names the cause and Retry renews the count | `lost retry` |
| MU4-closed (only Pi) | Two named retries finish after closing the browser during the first request. The next browser shows both new offers and one result | `wrong reason` |
| MU5-moved (only Pi) | Autoupdate names both version changes, an omitted language server and an installed dependency. Reload is due | `lost plugin line` |
| MU5-held (only Pi) | A dependent holds lib. A missing repository fails far. Retry updates far after the host recovers, leaving lib in place | `lost retry` |
| MU5-closed (only Pi) | The installed version stays put until the host answers. The next browser has the new version, one message and a reload notice | `lost notice` |
| MU6 (only Pi) | With autoupdate on and one plugin installed, neither a named update nor an update of both scopes requests a reload when nothing changes | `lost result` |
| MU7 (only Pi) | A second terminal removes one record during a refresh and another before a named update. Neither result offers Retry. The first keeps the current tab and marker | `wrong reason` |

The pin cannot hold a git response, fail a request, act from another terminal or update installed plugins. The comparable part of each Pi-only route ends before the first such difference. For MU2, the pin retains a check for a vanished plugin. For MU3-user, it has no files and no detail rows for each marketplace.

## Narrow screens

In 06-05 all 444 cases matched at 60×20. The run has 445 matching folders because K10-refuse also reopens at the restored size. On Marketplaces, `Actions ^A` fits between `Add marketplace ^N` and `Bootstrap ^B` on the line below Scope. The control costs no extra list row. A declared marketplace has its switch just above Remove marketplace. The added action leaves the other rows in place. At 60 columns a long source adds Info before Update marketplace. The three scope choices and both configuration choices on Autoupdate each fit on one line. The first sweep at 61×21 had 389 cases before Add. The longer routes below repeat that size after Remove. The controls took these places there.

| Page | Place of `Bootstrap ^B` | Effect |
| --- | --- | --- |
| Browse | A line of its own below Scope and Filters. With a filter set, Filters moves down and the control stands beside it | The list has one row fewer |
| Marketplaces | On a line of its own with `Add marketplace ^N`, below Scope | The list has one row fewer |
| Both, without any marketplace | The first line of the page. On Browse it has the marker, and on Marketplaces `Add marketplace ^N` stands before it with the marker | None |

## Autoupdate value

A field of Local wins over the same field of Base (LAYER-09). So the page takes the own value of Local, then that of Base, then the default for the name. An entry of Local without a value hides nothing. `browse.test.ts` has all 16 pairs of a file that has no entry, an entry without a value, on, and off, for `tools` and for the official name.

`MarketplaceEntry.layer` is one of `none`, `base`, `local` and `both`. The page and Info show the same name, scope, configurations, source and autoupdate value. Info keeps the full source. A missing declaration gets its own warning. A failed read gives only one of the five reasons from `narrowProbeError`. Available reads `unknown` while the installed names still come from that scope. A broken catalog keeps its actions.

The form for two declarations opens on the configuration that decides the current value, or Base for the default. The verb stays when the choice changes. A missing declaration closes the form. In the bulk form, each scope counts once per declared marketplace, by its effective value. Local only counts records with a Local declaration. The typed command for All also brings a differing Base into line when Local already has the requested value. The note names the additional Base writes without changing the effective count.

The result names the file for a choice and the scope for a twin with one declaration. When the new read shows an explicit Local override after a Base change or skip, the result ends with `Local keeps it off.` or `Local keeps it on.` A bulk change names one scope or both, with `(Local)` for Local only. An idempotent result says `already on` or `already off`. An empty bulk result succeeds without Retry. A partial failure lists completed changes in the failing scope. A failed Project stops User. A failed User follows the Project result. Retry repeats the command while a target still needs the requested value. A missing record or declaration has no Retry. No switch requires a reload.

| Case | What the user sees and what changes | Fault |
| --- | --- | --- |
| AU1 | One action changes the value immediately and keeps the marker on its opposite. Messages names the command | `lost row` |
| AU2 | With two declarations and no value, Base has the marker. Switching to Local writes only Local. The next form opens on Local | `lost result` |
| AU3-now | Base takes on. The result explains why Local keeps the marketplace off | `lost result` |
| AU3-already | Base was already on. The result explains the override. Both files keep their bytes | `lost result` |
| AU4-scope | All has three off and one on. Project has one off. User has two off and one on. The User result returns to Autoupdate | `lost result` |
| AU4-local | Project has no Local declaration. All has one. The command has `--local`, and only Local of User changes | `lost result` |
| AU1-left (only Pi) | A held read under the Project lock lets the user visit another marketplace. Its marker stays when the switch ends. The pin finishes immediately | `lost focus` |
| AU5 (only Pi) | Project changes both files and User changes Local only. The pin has no files to inspect | `lost result` |
| AU6 (only Pi) | The Project change succeeds before the User lock stops the command. Retry succeeds after the lock is free. The pin has no locks | `lost result` |
| MV1 | Twins have separate installed names, counts and actions | `lost row` |
| MV1-none (only Pi) | Removing a declaration by hand leaves the record visible with its default value. Neither page nor bulk form offers a switch. The pin has no undeclared record | `lost marketplace warning` |
| MV3 (only Pi) | After installation the catalog breaks. The page names the reason. A switch works, a repair restores the count, and the git host receives no request. The pin has no broken catalog | `lost marketplace warning` |

## Marketplace removal

The last action opens the question with Cancel selected. When Base and Local both declare the marketplace, a form starts on Base. Back from the question keeps the choice. RM1 cancels and then confirms, RM2 removes Local and confirms that Base keeps its bytes, and RM9 scrolls the question at 60×20. The eight actions on that page fit below two lines of marketplace details. Page Down moves ten rows. End reaches the last of the 21 rows. The buttons stay in place. From 61×21, End after Page Down leaves every cell unchanged. At 100×32 and 120×40 the whole question fits and Page Down also leaves every cell unchanged.

The question gives the scope, configuration and effect of removing the declaration. It lists every plugin to uninstall including unused dependencies, every retained plugin and its reason, and the other plugins that need one that goes. Disabled holders are marked. When plugins go, the question warns that their saved data goes and that a reload is needed. If an enabled holder stays, the question says when apply will disable it. When a refusal or a missing dependency list prevents a decision, the question explains why and offers only Cancel. A failed check for other holders gives a warning when the command can still decide.

| Case | Fault that the scenario detects |
| --- | --- |
| RM1 | `lost row` |
| RM2 | `missing retained declaration` |
| RM3 | `missing unused dependency` |
| RM4 | `missing retention reason` |
| RM5-warns | `missing needer` |
| RM5-refused | `missing refusal` |
| RM6 | `missing extra` |
| RM7-refused | `missing dependency error` |
| RM7-goes | `missing holder warning` |
| RM8, RM8-twin, RM8-left | `lost focus` |
| RM9 | `missing reload warning` |
| RM10 | `lost retry` |
| RM10-closed | `lost notice` |
| RM10-part | `missing failed plugin` |

The changed routes that show marketplace actions also check the new last row. End then Up reaches Update marketplace in MV1-none and the autoupdate switch in MV3.

| Case | Pi evidence beyond the common route | Why Pi supplies it |
| --- | --- | --- |
| RM3 | An unused dependency goes with its only holder, including both data folders. | The pin has no test for unused dependencies in marketplace removal |
| RM4 | A dependency keeps its record without a declaration, remains loaded and prevents a second removal. | The pin has no reason for retention outside the marketplace |
| RM5-warns | The result names both holders including the one installed after the question. Both load after Reload. Apply disables them and reports the missing dependency. | The pin has no cross-marketplace dependency or second writer |
| RM5-refused | A plugin in another marketplace blocks the Local removal. Cancel is the only choice. | The pin has no cross-marketplace dependency |
| RM6 | Another terminal installs a plugin. Both scopes keep their bytes. The browser presents both names and selects Cancel again. | The pin has no second writer |
| RM7-refused, RM7-goes | A required read blocks removal. An optional read gives a warning. A catalog that goes whole needs no read of its own. | The pin reads no damaged files |
| RM8-left | The user opens the installed plugin before the command finishes. The result closes the obsolete page on that tab. | The pin finishes at once |
| RM10-closed | The command holds its lock after close. A new browser has the result and reload notice. | The pin finishes at once |
| RM10-part | The changed agent file prevents one uninstall. The other succeeds. Retry asks about the remaining plugin. | The pin performs all removals together |

### What the command compares

The browser passes the source identity, the physical declarations and plugin keys it showed, and whether the question covered just one declaration. The typed command passes no expectation. Under the state lock, after checking the command's own refusals and before touching any plugin, the command refuses a replacement source, an additional declaration or key, a change from a layer removal to a full removal, or deletion of the whole data directory when the preview retained records. A narrower removal, fewer keys, a different order or different holders can proceed. The browser reads a fresh question on a changed preview.

### Ends and reference words

A saved full removal returns to the list and marks the successor, even if another terminal recreates the name before the list refreshes. Removing one of two declarations stays on the marketplace page, updates its counts and names the remaining declaration. An already absent record is reported as gone. A failure names its reason. The message names each uninstalled plugin and any kept workflow. A second offline read after saving names up to three enabled holders and a count for the rest. When that read fails, the message says what could not be checked.

The pin keeps its own command and layout. `wordRemoval` names the retaining configuration and adds the uninstalled keys to the message. It drops the pin's blanket dependency-retention and load-time disabling sentences. The browser names the actual retained plugins and explains that apply disables the affected ones. No comparison rule hides the Remove action.

### What stays and what Retry asks

RM3, RM4 and RM7 have no counterpart for these dependency and catalog decisions in the prototype. Their common routes compare the shared controls. For an automatically installed plugin that goes with its marketplace, `wordRemoval` supplies the unused dependency label from the fixture. On RM8 the reference offers the folder's catalog again on add. On RM8-twin it presents the single shared catalog of both records. On RM10 the reference fails once with the lock holder's explanation. The comparison recognizes both the removal form and its question when moving that failure to the marketplace page.

The saved result names the plugin that keeps the record and the holder that needs it. When no configuration declares the marketplace, the question explains that it removes what remains. If only needed dependencies remain, it names their holders and offers Cancel alone. A partial failure keeps the page, marks an error and names the uninstalled and failed plugins. Messages includes each failure and its causes. If some plugins went and the marketplace is still declared, it explains that apply installs them again. A successful uninstall sets the reload notice even when another uninstall failed.

A failure offers Open marketplace while the record exists in that scope. Retry also requires its original declaration if there was one. It reads the present record even when the source changed, asks with Cancel selected and takes a new answer. When the locked command finds a wider removal, new dependents or an unreadable index, the browser immediately reads the question again. The user can also reopen it from Messages.

A saved removal drops the record's pages, forms, Info and catalog as well as plugin pages with no remaining offer. A surviving offer renews the page. The current tab stays selected. Checks and excluded filters leave with the last record of the name. The marketplace search clears with the last record. An outside removal leaves the page text in place and its next action reports the missing marketplace.

### Longer routes

On 2026-12-28 (06-08) these comparisons ran at 120×40, 60×20, 61×21, 80×24 and 100×32. The first number counts transitions at the default size. The resize events of MV4 run only there.

| Route | Transitions | What the frames show |
| --- | --- | --- |
| MV4 | 13 | End, Up selects Enable autoupdate. The marker follows that action when Info appears or disappears at 60 and 100 columns and after the warning at 59 columns. The page has eight actions at 60 and seven at 100. The state remains visible. |
| Q1-box | 20 | The marketplace page reaches Remove marketplace and returns to Browse plugins. The catalog shows which rows have a box. |
| C8-long | 13 | End and three Up keys reach Info past Enable autoupdate and Update marketplace. Enter opens the source and End reaches the bottom. C8-apostrophe-info and C8-question-info share this route. |
| P8 | 16 | End reaches lib-40 and search narrows the list on Browse and in the catalog. |
| P9 | 40 | The pointer, wheel, arrows and drag operate on both lists with Bootstrap present on Browse. |
| P15 | 22 | The page keys move through the same 40 offers twice, with one fewer row in the catalog at 120 columns. |
| P15-mixed | 14 | Four descriptions change the first page of each list. The Pi scenario also tests a list of 60 with descriptions in the middle. |

### Remaining comparison rules

The only entries of `tui-unshipped.mjs` are Pending (tab, including compact position), Autoapply (Settings row and value), Import, Reset and Help (Settings rows and descriptions, plus the Help footer hint). The first two end in Phase 7, the rest in Phase 8. Replay skips the absent tab and rows, including their focus stops. The comparison records the pin's intervening frames. No key, row, gap or empty-state sentence of a marketplace is hidden.

The rules from [05-CASES.md](../05-installed-plugin-management/05-CASES.md#rules-of-the-comparison) and its [reviewed differences](../05-installed-plugin-management/05-CASES.md#reviewed-differences) still apply to plugin operations. In particular:

- The driver removes only matching idle Pi cells after exit or below the resize warning. Monochrome drops colors. D-PBT-06 marks the selected blank on an unstyled question. D-PBT-07 orders offers and installed names alphabetically. PBC-04 uses `Requires mcp` on Info. PBC-05 uses `fetch` in Messages for the pin's `info --fetch`.
- The pin gets component and dependency labels, omitted parts and runtime warnings from the fixture because it has no loader. A disabled plugin retains the offer's server warnings. A Local override gets its label and the refused change links back to the plugin. Update, reinstall, uninstall and prune keep their version, loss, saved data, holder and per-plugin result words. Long results point to Messages.
- The driver closes only the extra forms the pin leaves after a failure and preserves the reason and causes. Bootstrap, Add and install keep their forms. The fixture supplies the failed operation and its causes because the pin has only one generic error.

## Paths without a scenario of their own

Rechecked on 2026-12-28. `startAgain` sends a removal to `askMarket` for a fresh question and the other commands to `runMarket`. After submission `finish` records the result before `present` looks for a live browser. `show` checks the view again after the read.

| Path | Case that proves the same code | Why that is enough |
| --- | --- | --- |
| A removal started by Retry ends after navigation or close | RM8-left and RM10-closed | The new question sends the same command through the same session as a first attempt |
| A Retry of Bootstrap ends after its message or its browser closed | BS2-left and BS2-closed | It starts the same command in the same session. `finish` gives the result to the session and moves no page, wherever the command started |
| A retry of a single marketplace ends after close | MU5-closed and MU4-closed | The last target uses the same named handler and the session receives one result |
| A switch ends after the browser closes | BS2-closed, MU5-closed and the two closed-browser switch tests | `finish` gives success or failure to the session. A switch has no loop or reload of its own |
| An update ends while a different page is open | MU7 and the browser tests for renewal | The browser refreshes the records of open pages and only leaves the form that started the operation |

## Source audit

Each row links an obligation to a route, a unit test file or a review below. A comparison covers only the shared part of a route. The scenarios run the commands in Pi.

| Source | ID | Check | Evidence |
| --- | --- | --- | --- |
| Roadmap | 1 | Find a marketplace and open the right catalog | AD7-search, MV1, MV1-value |
| Roadmap | 2 | Edit, correct and reveal a source, or bootstrap once | AD2-long, AD3, AD4-paste, AD6, AD7-scope, AD12-message, BS4-retry, BS4-local, BS4-project, BS4-retry-project, MJ1 |
| Roadmap | 3 | Refresh one or several and separate the results | MU1, MU3-all, MU4, MU5-moved |
| Roadmap | 4 | Switch, count and write only the chosen declarations | AU2, AU4-scope, AU4-local, AU5 |
| Roadmap | 5 | Review before removing and retire only obsolete offers | RM1, RM2, RM4, RM6, RM8-twin |
| Roadmap | 6 | Keep the selected boxes through the complete marketplace page | Q1-box |
| Requirement | PBM-01 | Search, source, scope, configuration, counts, effective value and catalog | AD7-search, MV1, MV1-value, MV3, C8-long |
| Requirement | PBM-02 | Add a source, preserve refused input and reveal the result | AD1, AD6, AD7-scope, AD7-search, AD10, AD11, AD12-message |
| Requirement | PBM-03 | Add the official marketplace once in User | BS2-browse, BS3-project, BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| Requirement | PBM-04 | Named and scoped refresh with separate plugin outcomes | MU1, MU3-user, MU4, MU5-held, MU5-moved |
| Requirement | PBM-05 | Effective values, counts and writes | MV1-value, AU1, AU2, AU4-scope, AU4-local, AU5 |
| Requirement | PBM-06 | Preview deletions and retention, preserve other scopes, clean up | RM1, RM2, RM3, RM4, RM6, RM8, RM8-twin |
| Requirement | PBN-07 | Caret, cut, restore, Unicode and paste in Source and search | AD2-cut, AD2-long, AD3, AD4-paste, P8, `text-editor.test.ts` |
| Decision | D-01 | Use typed handlers and repeat checks under lock | `browse-market.test.ts`, RM6, MJ1 |
| Decision | D-02 | Choose only the record's scope and applicable layers | MV1, AU1, AU2, RM2 |
| Decision | D-03 | Separate success, no change and error from plugin results | AD8-same, AD9, MU4, MU5-held |
| Decision | D-04 | Opening forms stays offline | BS1, BS3, AD4-paste, `browse-market.test.ts` |
| Decision | D-05 | No cancellation after confirmation, result survives closing | BS2-closed, AD12-closed, MU4-closed, RM10-closed |
| Decision | D-06 | Same facts on page and Info, name deciding configuration | MV1, MV1-value, MV4, C8-long |
| Decision | D-07 | Counts and Browse follow the selected record | MV1, RM8-twin |
| Decision | D-08 | Keep actions for a broken catalog, explain a blocked removal | MV3, RM7-refused, RM7-goes |
| Decision | D-09 | Start in Source, edit, paste, leave with Escape | AD1, AD2-cut, AD2-long, AD3, AD4-paste, AD4-text |
| Decision | D-10 | One argument, including quotes and dashes | AD12-blank, AD12-quote, AD12-dash, AD12-message |
| Decision | D-11 | Ask for a source and preserve refused text and caret | AD5, AD6 |
| Decision | D-12 | Reveal only as needed, keep other filters | AD7-scope, AD7-search, AD10 |
| Decision | D-13 | Same, extra or conflicting declaration | AD8-same, AD8-local, AD9 |
| Decision | D-14 | Hide credentials, retain original for Retry | AD11, `market-command.test.ts`, `shown-command.test.ts` |
| Decision | D-15 | Name a dependency installed by Add and signal reload | AD12-needed, AD12-closed |
| Decision | D-16 | Offer Bootstrap on both tabs only when absent | BS1, BS3, BS3-project, BS2-browse |
| Decision | D-17 | Check again on Enter and Retry | BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| Decision | D-18 | Named refresh from page, scoped form starts on All | MU1, MU3-all, MU3-user |
| Decision | D-19 | Current, changed, failed, and retry only failures | MU3-all, MU4, MU4-kept, MU4-closed, MU7 |
| Decision | D-20 | Name versions, omissions, holds and failures, reload for plugin changes | MU5-moved, MU5-held, MU5-closed, MU6, MJ1 |
| Decision | D-21 | Renew open pages and drop obsolete checks and retries | MU2, MU7, `plugin-browser.test.ts`, `retry.test.ts` |
| Decision | D-22 | Choose the deciding layer and explain overrides | AU1, AU2, AU3-now, AU3-already |
| Decision | D-23 | Count by scope and configuration, hide zero actions | AU4-scope, AU4-local, AU5 |
| Decision | D-24 | Cancel first, choose a declaration if needed | RM1, RM2 |
| Decision | D-25 | Name removals, deleted data, holders and dependencies first | RM1, RM2, RM3, RM4, RM5-warns, RM9 |
| Decision | D-26 | Refuse a wider removal and renew the question | RM6, `removal-plan.test.ts` |
| Decision | D-27 | Give the reason and withhold Remove when blocked | RM5-refused, RM7-refused |
| Decision | D-28 | Retry asks again and requires a current target | RM10, RM10-part, `retry.test.ts` |
| Decision | D-29 | Select successor and keep other scope's catalog and checks | RM8, RM8-twin, RM8-left, MJ1 |
| Decision | D-30 | No hidden marketplace controls or shortened routes for them | Comparison self-test, Q1-box, C8-long, P8, P9, P15, P15-mixed |
| After research | Effective autoupdate | Local value, Base value, default | MV1-value, `browse.test.ts` |
| After research | Undeclared record | Omit switch, explain retention | MV1-none, RM4 |
| After research | Unreadable catalog | Keep row, block an unsafe removal | MV3, RM7-refused, RM7-goes |
| After research | Source text | Trim outer blanks only on submission | AD12-blank, AD12-dash, `market-command.test.ts` |
| After research | Outcomes | Use typed facts to distinguish identical rows | AD8-local, RM2, `browse-market.test.ts` |
| After research | Same folder, other spelling | Name the recorded source on conflict | AD9, `market-outcome.test.ts` |
| After research | Update | Account for missing rows, failures and lost parts | MU4-kept, MU5-moved, MU5-held, MU7 |
| After research | Bulk Autoupdate | Omit undeclared records | MV1-none, AU4-local |
| After research | Full removal | Name unused dependencies and warn about apply | RM3, RM5-warns |
| After research | One of two configurations | Block when a holder requires it | RM5-refused |
| After research | Evidence | Retire all three control entries | Rules of the comparison, comparison self-test |
| After research | Info | Same labels with a separate state | MV1-value, MV3, `plugin-browser.test.ts` |
| Edge | PBM-01, unreadable facts | Give the reason or unknown | MV3, assumption below |
| Edge | PBM-02, special paths | Leave validation to the command | Assumption below |
| Edge | PBM-02, duplicate | Repeat one declaration without writing again | AD8-same |
| Edge | PBM-03, idempotency | Hide both controls when either scope has it | BS2-browse, BS3-project |
| Edge | PBM-03, concurrency | Complete once across navigation or close | BS2-left, BS2-closed, `plugin-browser.test.ts` |
| Edge | PBM-03, race | Another terminal adds first | BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| Edge | PBM-04, repeat | Report no change | MU1, MU6 |
| Edge | PBM-04, concurrent change | Lock refusal, stale target and late result | MU7, `market-outcome.test.ts`, `plugin-browser.test.ts` |
| Edge | PBM-05, concurrent change | Recheck under lock after the count | AU6 for lock failure, assumption below |
| Edge | PBM-06, concurrent change | Compare membership under the lock | RM6, assumption below |
| Edge | PBM-06, partial failure | Name both outcomes and ask again | RM10-part |
| Edge | PBM-06, navigation | Keep tab and result across close and retire missing pages | RM8-left, RM10-closed |
| Edge | PBN-07, idempotency | Busy Enter, cut restore and replacement | AD2-cut, `text-editor.test.ts`, `plugin-browser.test.ts` |
| Edge | PBN-07, concurrency | Preserve input across resize, refresh and late answer | AD12-left, `plugin-browser.test.ts` |
| Edge | PBN-07, paste | A newline cannot confirm a form | AD4-paste |

## Inventory rows

The rows are those of [06-RESEARCH.md](06-RESEARCH.md), "Inventory of prototype behavior". The third column names the plan that owns the row. The last column gives its evidence.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| BS1 | An empty Browse starts on `Bootstrap ^B`. Enter opens its page | 06-01 | BS1, and E1 for both commands that open the browser |
| BS2 | The page says what it downloads. It adds, returns, and Browse shows the offers | 06-01 | BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed |
| BS3 | It shows on both tabs while no scope has the marketplace, and not when only Project has it | 06-01 | BS3, BS3-project |
| BS4 | It arrived meanwhile: action and Retry say so and add nothing | 06-03, 06-09 | BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| AD1 | `Add marketplace ^N` opens with the caret in Source, User, Base | 06-02 | AD1. The search field takes the key too: `plugin-browser.test.ts` |
| AD2 | Words, cuts, Ctrl+Y and Alt+Y over both fields, wide characters, a text wider than the field | 06-02 | AD2-cut, AD2-long |
| AD3 | Alt+Delete, Home and End in Source | 06-02 | AD3. All sequences of each key in both fields: `text-editor.test.ts` |
| AD4 | A paste never submits. `/` and `?` are text | 06-02 | AD4-paste, AD4-text |
| AD5 | Empty: `Enter a marketplace source.`, gone at the first letter | 06-02 | AD5 |
| AD6 | A refused source stays with reason and caret, is corrected and added | 06-02 | AD6, AD6-retry |
| AD7 | The new record has the cursor. Only a hiding scope or search changes | 06-02 | AD7-scope, AD7-search |
| AD8 | `Marketplace tools is already added in User scope.`, `Declared marketplace tools in Local.` | 06-03 | AD8-same, AD8-local |
| AD9 | Another source under the name is an error that names the recorded one | 06-03 | AD9 |
| AD10 | The name in the other scope: the result says the scope, the filter stays | 06-03 | AD10 |
| AD11 | A credential shows in no place, and Retry works | 06-03 | AD11 |
| AD12 | A waiting dependency is named, reload due. Blanks, quotes, `~`, `--` in a source | 06-03, 06-10 | AD12-needed, AD12-closed, AD12-left, AD12-blank, AD12-quote, AD12-home, AD12-dash, AD12-message |
| MU1 | `Update marketplace` runs from the page, and the marker stays | 06-04 | MU1 |
| MU2 | A new catalog renews counts, offers, open pages and checks | 06-04 | MU2 |
| MU3 | `Actions ^A`, `Update marketplaces` with All, Project, User | 06-04 | MU3-all, MU3-user |
| MU4 | One of several is unreachable: named, and Retry takes it alone | 06-04 | MU4, MU4-kept, MU4-closed |
| MU5 | Plugins of the update: versions, lost, held, failed, new dependency | 06-04 | MU5-moved, MU5-held, MU5-closed |
| MU6 | Nothing new: `already up to date`, no reload | 06-04 | MU6 |
| MU7 | The record goes during the update | 06-04 | MU7 |
| AU1 | One configuration: runs at once, and the row changes its verb | 06-05 | AU1, AU1-left |
| AU2 | Two: a form on the deciding one | 06-05 | AU2 |
| AU3 | Local overrides: the result names it | 06-05 | AU3-now, AU3-already |
| AU4 | Bulk form: scope, `All` / `Local only`, counts | 06-05 | AU4-scope, AU4-local |
| AU5 | What is written to the four files | 06-05 | AU5 |
| AU6 | One scope fails, the other is done | 06-05 | AU6 |
| RM1 | The question, Cancel selected, names plugins and data | 06-06 | RM1 |
| RM2 | Two configurations: form, question, `Base still declares it.` | 06-06 | RM2 |
| RM3 | Unused dependencies go and are named | 06-07 | RM3 |
| RM4 | A needed dependency and its record stay | 06-07 | RM4 |
| RM5 | A plugin elsewhere needs one: a warning, or a refusal for one of two files | 06-06 | RM5-warns, RM5-refused |
| RM6 | Another Pi installed a plugin: nothing goes, a fresh question | 06-06 | RM6 |
| RM7 | A catalog that cannot be read: reason, no Remove. Without a dependency it can go | 06-07 | RM7-refused, RM7-goes |
| RM8 | After it: the next row, and name, checks and Retry go. The other scope stays | 06-07 | RM8, RM8-twin, RM8-left |
| RM9 | A long question at 60×20 keeps Cancel in view | 06-06 | RM9 |
| RM10 | Retry of a failed removal asks again | 06-07 | RM10, RM10-closed, RM10-part |
| MV1 | Page: source, counts, autoupdate, configuration, who decides | 06-05. 06-01 delivered the value of autoupdate | MV1, MV1-value, MV1-none |
| MV2 | All actions of the page, packed at 60×20 | 06-06 the packed page, 06-08 the route Q1-box | RM9, Q1-box, MV4 |
| MV3 | The page of an unreadable catalog | 06-05 | MV3 |
| MV4 | A resize keeps the marked action | 06-08 | MV4, `plugin-browser.test.ts` |

## Prohibitions that a person must judge

| Plan | What must not happen | How to check |
| --- | --- | --- |
| 06-01 | Display a shadowed value | MV1-value and the full layer table in `browse.test.ts` |
| 06-01 | Claim Bootstrap added an existing record | BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project |
| 06-01 | Substitute a different source, scope or configuration | BS2-browse inspects the declaration and host |
| 06-02 | Add special handling for other drives, devices or pipes | Flagged assumptions |
| 06-02 | Submit a paste | AD4-paste and the input tests |
| 06-02 | Split a source or parse flags out of it | AD12-blank, AD12-quote, AD12-dash |
| 06-02 | Change refused text | AD6 and MJ1 correct it in place |
| 06-03 | Disclose a credential outside Source, including transient rows, command or debug log | AD11, `plugin-picker.test.ts`, `shown-command.test.ts` and the credential tests |
| 06-03 | Omit installed or failed dependencies | AD12-needed, AD12-closed, `market-outcome.test.ts` |
| 06-03 | Retry a Bootstrap that has already succeeded elsewhere | BS4-retry and BS4-retry-project count requests. `browse-market.test.ts` covers the interval after refresh |
| 06-04 | Call an unreached marketplace current | MU4, MU4-kept, MU7 |
| 06-04 | Omit plugin moves, losses, holds or errors | MU5-moved, MU5-held |
| 06-04 | Retry a successful catalog | MU4, MU4-closed |
| 06-05 | Present unknown data as zero or off | MV3, Flagged assumptions |
| 06-05 | Trust an earlier count after a concurrent change | Flagged assumptions |
| 06-05 | Write outside the counted selection | AU4-local and AU5 inspect the files. See the Base alignment caveat under Autoupdate value |
| 06-05 | Ignore a Local override in a result | AU3-now, AU3-already |
| 06-05 | Present an unreadable catalog as empty | MV3 |
| 06-06 | Treat order or version alone as widening a removal | Flagged assumptions |
| 06-06 | Delete more than the question named | RM6 and the two checks in `removal-plan.test.ts` |
| 06-06 | Offer removal without warning about deleted data | RM1, RM3, RM9 |
| 06-06 | Treat a failed read as proof of no holders | RM7-refused, RM7-goes |
| 06-07 | Remove on Retry before another confirmation | RM10, RM10-part |
| 06-07 | Hide either side of partial failure | RM10-part |
| 06-08 | Promise cancellation, undo or Keep data for a marketplace | Read the browser paragraphs in both languages against RM1, RM3, RM4, RM5-warns and the closed-browser cases |
| 06-10 | Show a command that reads the source as a flag | AD12-message checks both Messages views and runs the literal command in Pi |

## Flagged assumptions

The following edges have no assigned class. Each has a limit to its proof.

- PBM-02. Other drives, devices and named pipes go to the same typed source reader. The tests use ordinary local paths and git hosts. They do not open a device or a pipe.
- PBM-01. A missing fact should show as unknown or with its reason. MV3 covers catalog failure. A default autoupdate value on an undeclared record in MV1-none is a known policy value.
- PBM-05. A second writer can change the records after counting. The typed command reads again and its result wins. AU6 tests contention. It cannot establish every ordering of two writes.
- PBM-06. The expectation protects membership and the distinction between one declaration and the entire record. A replacement version under the same key requires no new confirmation. RM6 covers an additional key.

## Pi only

| Cases | Why the shared route is insufficient |
| --- | --- |
| BS2-left, BS2-closed, BS4-action, BS4-retry, BS4-local, BS4-project, BS4-retry-project | Delayed effects and a second writer |
| AD11, AD12-blank, AD12-quote, AD12-home, AD12-dash, AD12-message | Live credentials, typed parser, file bytes and a real refusal |
| AD12-needed, AD12-closed, AD12-left | Dependency installation and late results |
| MV1-none, MV3 | Undeclared state and a broken catalog |
| MU4, MU4-kept, MU4-closed, MU5-moved, MU5-held, MU5-closed, MU6, MU7 | Broken hosts, plugins on disk, retries and races |
| AU1-left, AU5, AU6 | Late answers, file contents and lock failure |
| RM3, RM4, RM5-warns, RM5-refused, RM6, RM7-refused, RM7-goes | Dependency graph, data, concurrent writer and bad catalog |
| RM8-left, RM10-closed, RM10-part | Late answer and partial removal |
| MJ1 | The comparison ends after installation. Pi updates the plugin and checks live skill and MCP availability after both reloads |

MU2 also checks disappearing selection in Pi and MU3-user checks scoped writes and result details there. P15-mixed uses a separate Pi scenario for a page boundary among tall entries. The comparison covers mixed heights at the start of both lists.

## Weak proofs

The following cases have an injected assertion failure and a clean rerun. They lack a product failure on a valid earlier scenario or cover a path that already worked. Fixture, navigation and wording mistakes are excluded as evidence of product failure.

| Plan | Cases | Reason |
| --- | --- | --- |
| 06-01 | BS3-project, BS2-closed | The absent control or shared completion behavior already held |
| 06-02 | AD2-cut, AD2-long, AD4-paste, AD4-text, AD7-scope, AD7-search | The shared editor and record selection shipped first |
| 06-03 | AD8-same, AD10, AD11, AD12-blank, AD12-quote, AD12-home, AD12-dash, AD12-left | Existing behavior, corrected setup or expectations. AD11 also has a failing credential detector test |
| 06-05 | AU1-left | The existing completion path kept focus |
| 06-07 | RM3, RM7-refused, RM8-twin, RM10-closed | Passed before the corresponding change once fixtures were valid |
| 06-08 | MJ1 and the longer routes | Integration of existing actions. MV4 separately failed on the old resize code in Pi and the unit test |

## Review cases

The fault runs for the new review cases replace the decisive message with a false success (`stale acceptance`). RM1-data and RM6-config instead drop the data warning and extra declaration respectively. AD11 keeps its `leaked source` fault. The clean runs keep those rows intact.

- RM1-data runs only in Pi. It cancels, checks the file saved by an earlier uninstall with `--keep-data`, then removes the marketplace and checks that its data directory is gone. For full removals the reference supplies the warning about all saved data because the prototype has no such directory.
- RM6-config runs only in Pi. Another terminal declares the marketplace and then adds an unapplied Local plugin key while the question is open.
- AD11 includes a port, an @ in a query value and a second question mark in the token. Browser tests also exercise SCP addresses in progress and Messages. Retry must still reach the exact mapped address, and raw terminal events must hide the suffix everywhere outside the Source field.
- MU5-replaced compares a named update after publication. In Pi a second terminal replaces the failed target before Retry reads its source again.
- MU5-refused runs only in Pi. It checks the state generation again when the user submits a bulk update.
- The dependency installer throwing after an update is an internal fault. The marketplace result tests use the captured command error after both kinds of successful row, with and without a retry target. The typed update tests cover the throw itself.
- AU5-empty runs only in Pi. The fixture removes the last Local declaration while the bulk autoupdate form is open.
- AU6-partial runs only in Pi. A linked Local file makes the second write fail after the Base change. The typed and browser tests both check that the command keeps its first write.
- AU4-base runs only in Pi. The scenario checks the extra Base write while the Local value stays on.
- AU3-refresh runs only in Pi. The scenario makes User unreadable while applying a Project setting.
- A handler fixture makes Local unreadable after a Base write and before the browser reads the new settings. The result keeps the refresh warning and makes no claim about Local.
- RM4-neither runs only in Pi. It checks the reason for keeping an installation after both files stop naming it.
- AD8-repair runs only in Pi. It removes a registered checkout, makes the host unavailable and retries the download after the host recovers.
- RM10-part keeps its `missing failed plugin` fault. On Retry the question lists the remaining installation and the Base declaration left behind by the successful uninstall.

## Second review

- AD11 checks the Add address throughout the terminal session. The hosted HTTP 503 case in `market-outcome.test.ts` also sends the typed failure through notification capture and checks both cause lines. The terminal fixture maps a git repository and cannot inject a hosted download error.
- RM6-config covers an edit before the lock. The removal command tests also edit the configuration from the unstage callback while the lock is held, verify the retained record and check reload advice. The browser test checks the resulting request for a new question.
- MU5 exercises Retry after an interrupted batch. The typed handler tests record the active source at each dispatch. The browser tests inject a throw after a catalog row and check the exact one-source and multi-source retry sets, since the terminal cannot replace the dependency installer.
- MU5-replaced covers a fresh read before Retry. A paused two-source dispatch and a refusal under the scope lock exercise a replacement during the first update. The test checks that the second source receives no refresh, and Messages names the source change.
- AU6-replaced runs only in Pi with the `stale acceptance` fault. It holds the User lock on Enable, swaps the source, then retries. The new declaration stays disabled. The transaction test covers a swap after the fresh read and before the write.
- AD8-folder runs only in Pi with the `stale acceptance` fault. It restores a failed Add for a User marketplace. A different record has the same path spelling but a different root. The new source must still be added. Update and autoupdate also compare the recorded path root under the lock.
- AU6-partial now includes beta in both layers, explicitly disabled. Base changes for tools and beta. Local still disables beta when the link refuses the second save. The typed notification stays unchanged.
- MV4-hidden exercises a resize under an open form in both directions and the fallback when Info disappears. The `lost focus` fault removes the Enable mark on return.

## Third review

- AD11 covers terminal output. The hosted-source-update feature checks both HTTP 503 lines against the loopback host. The captured Add test uses a fragment and a quoted path. Named and bulk refresh tests check the same query in both lines.
- AD11-slash runs only in Pi. A refused Add with an empty authority must mask the command in Messages. The `leaked source` fault inserts the user name and password outside the field. Progress and saved command tests include both three and four slashes.
- AD8-alias uses `stale acceptance` to catch a second Add after a GitHub alias arrived. Only Pi can change the records between attempts. Retry and the locked switch tests also distinguish a Git URL ending in `.json.git` from a hosted `.json` catalog.
- AU6-declaration uses `stale acceptance` to catch Retry enabling the wrong declaration. Only Pi can replace Base while the User lock is held. The transaction tests replace Base and Local independently after the fresh read.
- RM1-data also has a transaction test that uses the completion cache callback to run a new Add under the same name. The terminal cannot pause at this callback. The test verifies that the new file survives. A missing record also leaves data alone.
- RM6-config also checks an invalid Base and a new Local declaration in separate transaction tests. The cascade callback makes each change after the uninstall starts. Both tests check that Base stays intact, the record remains and the message identifies the completed uninstall and advises reload.
- AU1-quoted is specific to Pi's typed command parser. The terminal enables a two-word name and checks its quotes in Messages. The `stale acceptance` fault replaces the success with another action. The parser tests also cover quotes, `@` and embedded flag text.
- MU5-notices updates an installed plugin with an agent and an MCP server. Both MCP implementations show the two staging warnings before the file notice, with success and reload intact. The `lost staging warning` fault removes the dropped field from Messages. Add and Remove also exercise both kinds of warning through notification capture.

## Maintainer review and plugin options

The table below replaces earlier instructions for the listed journeys in
[01-CASES](../01-persistent-browser-and-first-install/01-CASES.md),
[02-CASES](../02-search-and-navigation/02-CASES.md),
[03-CASES](../03-fetch-messages-and-reload/03-CASES.md),
[04-CASES](../04-compatibility-and-batch-installs/04-CASES.md),
[05-CASES](../05-installed-plugin-management/05-CASES.md) and the preceding
marketplace inventory. The earlier results describe the builds tested at the time.
Each link goes to the setup, scope, command, keys and outcome for that example.
The final column gives the numbered assertion and the fault it detects.
The saved evidence also records the profile, source location and number of steps.
The terminal comparison uses the original archived browser up to each recorded
difference. Pi exercises the remaining steps with local marketplaces.

| Decision | What to check |
| --- | --- |
| D-PBT-09 | Y36-confirm and B10-confirm reopen Keep data. P34-changed refuses a wider prune. D09-P, D09-U, D09-R, D09-B and D09-M report incomplete cleanup. |
| D-PBT-10 | R34-offer checks the new omissions. R34-long checks scrolling with fourteen omitted servers. MU6-auto-omissions and the batch cases keep the loss warning visible. V11-hooks replaces V11-option because an unset field no longer means a missing component. |
| D-PBT-11 | H3-model checks the original model recorded in the generated agent. Automatic mapping removes the old checkbox from every install and update path. AW1, AW2, AW3 and I8 cover Local precedence, Retry and Apply. |
| D-PBT-12 | AU6 and AU7 leave completed scopes alone. AU8 keeps the unstarted scope and narrows the notice after the other scope changes. W5-closed checks what continues after close and where the result appears. |
| D-PBT-13 | DC1 and RM5-warns require a new answer for a new dependent. DC3 permits a change of order. RM7-goes now requires a readable surviving declaration. |
| D-PBT-14 | RT1 and RT2 identify the holders after the first result clears, including changes in another session. |
| D-PBT-15 | U5-uncheck and U5-empty cover deselection. E-ctrl-a checks the cursor in an active search. |
| D-PBT-16 to D-PBT-18 | OC1 replaces H8-options. OC2 through OC12 cover required and optional values, defaults, saved settings, dependencies, batches, explicit Enable, Space, secrets and late results. The direct command and marketplace picker have separate [Configure tests](../../../features/plugin/configure.feature). |

### bulk.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| B2-installed | [Update plugins takes both scopes and names what it leaves out](../../../features/plugin/tui/bulk.feature#L52) | 17 · wrong neighbor |
| B3-market | [Update plugins of a marketplace opens on Configurations](../../../features/plugin/tui/bulk.feature#L126) | 15 · wrong neighbor |
| B4-local | [Update plugins can take only the plugins of Local](../../../features/plugin/tui/bulk.feature#L209) | 15 · wider update |
| B10-confirm | [Retry asks before reinstalling the remaining plugins](../../../features/plugin/tui/bulk.feature#L512) | 19 · missing reinstall question |
| B9-disabled | [Reinstall plugins leaves disabled plugins alone and names them](../../../features/plugin/tui/bulk.feature#L723) | 17 · lost group |
| B11-option | [An option without a value is no content that a reinstall left out](../../../features/plugin/tui/bulk.feature#L872) | 10 · wrong reason |

### catalog-text.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| C8-stale | [A hidden source change invalidates the selected offer](../../../features/plugin/tui/catalog-text.feature#L157) | 15 · stale acceptance |
| C9-start | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["❯ Install","❯ Install","│ ❯ Install"]` | 10 · forged action |
| C9-wrap | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["123456789012345678901234567890123456789012345678901       ❯ Install","❯ Install","123456789012345678901234567890123456789012345678901\n│ ❯ Install"]` | 10 · forged action |
| C9-feedback | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["✓ Installed","✓ Installed","│ ✓ Installed"]` | 10 · forged result |
| C9-join-start | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["\\u034f❯ Install","❯ Install","│ \\u034f❯ Install"]` | 10 · forged action |
| C9-join-wrap | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["123456789012345678901234567890123456789012345678901       \\u034f❯ Install","❯ Install","123456789012345678901234567890123456789012345678901\n│ \\u034f❯ Install"]` | 10 · forged action |
| C9-join-ok | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["\\u034f✓ Installed","✓ Installed","│ \\u034f✓ Installed"]` | 10 · forged result |
| C9-join-stop | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) · `["\\u034f⊘ Install failed","⊘ Install failed","│ \\u034f⊘ Install failed"]` | 10 · forged result |
| C5 | [Catalog text cannot forge an action](../../../features/plugin/tui/catalog-text.feature#L336) | 16 · forged success |

### configure.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| OC2 | [A detail install asks for a missing required value](../../../features/plugin/tui/configure.feature#L6) | 9 · missing option |
| OC3 | [Optional-only detail install goes straight to Configure options](../../../features/plugin/tui/configure.feature#L55) | 8 · lost result |
| OC4 | [A detail install accepts a default for a required value](../../../features/plugin/tui/configure.feature#L106) | 8 · lost result |
| OC5 | [A detail install accepts a saved requirement while a sibling is unset](../../../features/plugin/tui/configure.feature#L147) | 9 · lost result |
| OC6 | [A detail install skips a requirement declared only by a dependency](../../../features/plugin/tui/configure.feature#L198) | 8 · lost result |
| OC7 | [Marked installation never opens Configure](../../../features/plugin/tui/configure.feature#L230) | 8 · lost result |
| OC8 | [Marked installation of several plugins also skips Configure](../../../features/plugin/tui/configure.feature#L271) | 8 · lost result |
| OC9 | [Disabled details open Configure options for the selected scope](../../../features/plugin/tui/configure.feature#L303) | 19 · exposed secret |
| OC10 | [Explicit Enable asks even for an unset optional default](../../../features/plugin/tui/configure.feature#L384) | 14 · missing option |
| OC11 | [Space enables without a form](../../../features/plugin/tui/configure.feature#L440) | 11 · lost result |
| OC12 | [A late result cannot replace another page](../../../features/plugin/tui/configure.feature#L485) | 14 · lost result |

### fetch.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| X14-info | [Info that opened during a fetch shows what the fetch got](../../../features/plugin/tui/fetch.feature#L358) | 13 · stale contents |

### install-configuration.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| I2-user-base | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) · `["user","( ) Project (this repository)  (x) User (all projects)","Enter","claude-plugins.json"]` | 15 · wrong layer |
| I2-user-local | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) · `["user","( ) Project (this repository)  (x) User (all projects)","Home Down Right End Enter","claude-plugins.local.json"]` | 15 · wrong layer |
| I2-project-base | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) · `["project","Project (this repository)","Enter","claude-plugins.json"]` | 15 · wrong layer |
| I2-project-local | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) · `["project","Project (this repository)","Home Right End Enter","claude-plugins.local.json"]` | 15 · wrong layer |
| I6 | [A scope change restores the preferred configuration](../../../features/plugin/tui/install-configuration.feature#L58) | 15 · wrong layer |
| I6-local | [A user marketplace declared only in local fixes the configuration](../../../features/plugin/tui/install-configuration.feature#L109) | 11 · wrong layer |
| I8-user-base | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) · `["user","base","Home Down Right End Enter","claude-plugins.json","claude-plugins.local.json"]` | 11 · lost declaration |
| I8-user-local | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) · `["user","local","Enter","claude-plugins.local.json","claude-plugins.json"]` | 11 · lost declaration |
| I8-project-base | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) · `["project","base","Home Right End Enter","claude-plugins.json","claude-plugins.local.json"]` | 11 · lost declaration |
| I8-project-local | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) · `["project","local","Enter","claude-plugins.local.json","claude-plugins.json"]` | 11 · lost declaration |
| I9-user-base | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) · `["user","claude-plugins.json","( ) Project (this repository)  (x) User (all projects)"]` | 9 · missing diagnostic |
| I9-user-local | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) · `["user","claude-plugins.local.json","( ) Project (this repository)  (x) User (all projects)"]` | 9 · missing diagnostic |
| I9-project-base | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) · `["project","claude-plugins.json","Project (this repository)"]` | 9 · missing diagnostic |
| I9-project-local | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) · `["project","claude-plugins.local.json","Project (this repository)"]` | 9 · missing diagnostic |
| R5-local | [A declaration-only install preserves the existing installation](../../../features/plugin/tui/install-configuration.feature#L222) | 14 · lost adopted marketplace |
| R5-base | [A declaration-only install preserves the existing installation when adding Base](../../../features/plugin/tui/install-configuration.feature#L257) | 15 · unexpected enabled field |
| AW1-local | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) · `["true","false","Local","{\"enabled\":false}"]` | 12 · missing Apply warning |
| AW1-base | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) · `["false","","Base","{}"]` | 12 · missing Apply warning |
| AW1-both | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) · `["false","false","Local","{\"enabled\":false}"]` | 12 · missing Apply warning |

### install-many.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| U5-uncheck | [Space removes a plugin from Selected plugins](../../../features/plugin/tui/install-many.feature#L5) | 13 · wrong selection |
| U1-two | [Two checked plugins install one after the other](../../../features/plugin/tui/install-many.feature#L58) | 17 · missing skill |
| U2-one | [One checked plugin shows its offer and loses its check after the install](../../../features/plugin/tui/install-many.feature#L131) | 6 · wrong selection count |
| U3-scope | [The form of several plugins offers only a scope that fits all](../../../features/plugin/tui/install-many.feature#L177) | 11 · wrong scope |
| U22-lacks | [The form of several plugins leaves out a scope that lacks one of them](../../../features/plugin/tui/install-many.feature#L220) | 7 · wrong scope |
| U24-nofit | [A plugin that the scope does not have is named and gets no Partial](../../../features/plugin/tui/install-many.feature#L248) | 11 · forged action |
| U5-list | [Selected plugins lists the plugins and opens their pages](../../../features/plugin/tui/install-many.feature#L308) | 6 · lost member |
| U6-follow | [The form follows what the user installs from its list](../../../features/plugin/tui/install-many.feature#L430) | 11 · wrong selection count |
| U8-partial | [A batch that only lacks Partial keeps its form](../../../features/plugin/tui/install-many.feature#L590) | 10 · write on cancel |
| U10-names | [A long result names three plugins and counts the rest](../../../features/plugin/tui/install-many.feature#L673) | 12 · lost names |
| U13-message | [The message of a batch lists the command of each plugin](../../../features/plugin/tui/install-many.feature#L707) | 7 · forged action |
| U18-one | [One checked remote plugin is fetched before it is installed](../../../features/plugin/tui/install-many.feature#L809) | 11 · lost cancel |
| U11-known | [Partial covers only the plugins whose content was known](../../../features/plugin/tui/install-many.feature#L875) | 14 · missing skill |
| U25-late | [A plugin that needs Partial and came in as a dependency is named as installed](../../../features/plugin/tui/install-many.feature#L1158) | 11 · wrong reason |
| U26-held | [A plugin that turns out to need Partial is not brought in by the next one](../../../features/plugin/tui/install-many.feature#L1197) | 9 · lost names |
| U26-part | [A plugin that itself needs Partial brings in no plugin that turns out to need it](../../../features/plugin/tui/install-many.feature#L1235) | 10 · lost names |
| U17-closed | [Closing the browser lets the running plugin finish and starts no other](../../../features/plugin/tui/install-many.feature#L1270) | 21 · lost retry |
| AW3 | [A batch identifies the plugins Apply would disable](../../../features/plugin/tui/install-many.feature#L1337) | 18 · missing Apply warning |

### install-partial.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| H1-partial | [Partial names what it omits and installs the rest](../../../features/plugin/tui/install-partial.feature#L7) | 17 · lost omission |
| H1-refused | [Install without Partial starts no command](../../../features/plugin/tui/install-partial.feature#L115) | 14 · double lock |
| H3-model | [An install keeps the agent's model in its provenance](../../../features/plugin/tui/install-partial.feature#L151) | 12 · lost model |
| H4-long | [Long compatibility text leaves the choices in place](../../../features/plugin/tui/install-partial.feature#L232) | 12 · wrong range |
| OC1 | [An unset option needs no consent to a partial install](../../../features/plugin/tui/install-partial.feature#L306) | 10 · missing option |
| J7-moved | [New omissions after the offer stop an install without Partial](../../../features/plugin/tui/install-partial.feature#L404) | 11 · lost omission |
| J2-omits | [A download that finds omissions asks for Partial](../../../features/plugin/tui/install-partial.feature#L471) | 9 · write on cancel |
| J6-consent | [Partial checked before the download does not cover what it finds](../../../features/plugin/tui/install-partial.feature#L545) | 9 · write on cancel |
| J8-named | [The result names omissions that came after the consent](../../../features/plugin/tui/install-partial.feature#L608) | 12 · lost omission |

### install-results.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| R11-agent | [A successful install reports its missing agent companion](../../../features/plugin/tui/install-results.feature#L6) | 14 · lost result |
| R12-disabled | [A plugin that installs disabled stays disabled on another Enter](../../../features/plugin/tui/install-results.feature#L72) | 16 · unchanged enabled |
| J9-broken | [An install that finds the plugin unavailable shows the reason](../../../features/plugin/tui/install-results.feature#L413) | 11 · wrong reason |
| R14-control | [A delayed marketplace refresh shows the installation result](../../../features/plugin/tui/install-results.feature#L569) | 28 · lost final warning |
| R14-short | [Down during a marketplace refresh preserves the short result](../../../features/plugin/tui/install-results.feature#L751) | 28 · lost final warning |
| R14-long | [Down during a marketplace refresh preserves the last warning](../../../features/plugin/tui/install-results.feature#L933) | 52 · lost final warning |
| U14-omits | [A result names the parts that a dependency loses](../../../features/plugin/tui/install-results.feature#L1242) | 13 · lost omission |

### install-scope.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| I3 | [A project installation uses a user marketplace only when the project lacks it](../../../features/plugin/tui/install-scope.feature#L6) | 16 · disabled |
| I4 | [A scope change replaces the offer before confirmation](../../../features/plugin/tui/install-scope.feature#L48) | 13 · stale offer |
| I5 | [A missing offer in an existing project marketplace prevents fallback](../../../features/plugin/tui/install-scope.feature#L130) | 9 · wrong scope |
| I7-user-base | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) · `["user","","user","Project (this repository)","Enter","Project","● app (installed)  @tools  [project]","❯ ● app (installed)  @tools  [user]","project","claude-plugins.json"]` | 19 · wrong layer |
| I7-user-local | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) · `["user","--local","user (Local)","Project (this repository)","Home Right End Enter","Project","● app (installed)  @tools  [project]","❯ ● app (installed)  @tools  [user]","project","claude-plugins.local.json"]` | 19 · wrong layer |
| I7-project-base | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) · `["project","","project","User (all projects)","Home Right End Enter","User","❯ ● app (installed)  @tools  [project]","● app (installed)  @tools  [user]","user","claude-plugins.local.json"]` | 19 · wrong layer |
| I7-project-local | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) · `["project","--local","project (Local)","User (all projects)","Enter","User","❯ ● app (installed)  @tools  [project]","● app (installed)  @tools  [user]","user","claude-plugins.json"]` | 19 · wrong layer |
| H5-scope | [A change of the scope keeps the options and the marker](../../../features/plugin/tui/install-scope.feature#L237) | 9 · lost focus |
| H6-second | [A second scope shows what the marketplace offers now](../../../features/plugin/tui/install-scope.feature#L318) | 10 · stale offer |
| H7-offer | [Another scope shows its own offer](../../../features/plugin/tui/install-scope.feature#L363) | 10 · stale offer |

### install.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| I1 | [Add a local marketplace and install through a resized browser](../../../features/plugin/tui/install.feature#L7) | 28 · missing skill |
| R1 | [Repeated confirmation installs the plugin once](../../../features/plugin/tui/install.feature#L130) | 39 · double lock |
| I10 | [An installed server is available through the active MCP implementation](../../../features/plugin/tui/install.feature#L286) | 16 · absent server |
| J1-remote | [Installing a remote plugin downloads it first](../../../features/plugin/tui/install.feature#L370) | 18 · missing skill |

### marketplace-autoupdate.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| AU6 | [A scope that fails is named beside the one that is done](../../../features/plugin/tui/marketplace-autoupdate.feature#L403) | 15 · lost result |
| AU7-enable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · `["noautoupdate","Down","Enable","Enabled","true","true","scope","autoupdate","user"]` | 27 · changed project |
| AU7-enable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · `["noautoupdate","Enter Down","Enable","Enabled","false","true","scope (Local)","autoupdate","user --local"]` | 27 · changed project |
| AU7-disable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · `["autoupdate","Down","Disable","Disabled","false","false","scope","noautoupdate","user"]` | 27 · changed project |
| AU7-disable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) · `["autoupdate","Enter Down","Disable","Disabled","true","false","scope (Local)","noautoupdate","user --local"]` | 27 · changed project |

### marketplace.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| RT1 | [An undeclared marketplace names the plugin that keeps it](../../../features/plugin/tui/marketplace.feature#L144) | 15 · missing retention after notice expires |

### messages.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| X31-message | [The message of several plugins lists each one](../../../features/plugin/tui/messages.feature#L643) | 32 · lost plugin line |

### navigation.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| K10-install | [Installing from a marketplace preserves every parent page](../../../features/plugin/tui/navigation.feature#L6) | 29 · lost focus |
| K10-reopen | [Installing from a marketplace keeps the summary alphabetical after reopening](../../../features/plugin/tui/navigation.feature#L214) | 36 · installation order |
| K10-refuse | [A refused marketplace action keeps the scoped Back path](../../../features/plugin/tui/navigation.feature#L578) | 30 · lost focus |

### operations.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| W5-closed | [Closing during a marketplace change leaves its result in Messages](../../../features/plugin/tui/operations.feature#L7) | 10 · lost result |
| W5-toggle | [Space changes a plugin without leaving the list](../../../features/plugin/tui/operations.feature#L223) | 12 · lost progress |
| W8-gone | [Install works on a page whose marketplace left the scope meanwhile](../../../features/plugin/tui/operations.feature#L374) | 22 · lost focus |

### plugin-info.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| D8 | [Info names the options that are not set](../../../features/plugin/tui/plugin-info.feature#L130) | 10 · missing fact |
| D9 | [Info marks a companion extension that is not loaded](../../../features/plugin/tui/plugin-info.feature#L177) | 7 · missing fact |
| D9-variables | [Info names the variables that a server does not get](../../../features/plugin/tui/plugin-info.feature#L226) | 8 · missing fact |

### pointer.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| P18 | [Long Info scrolls by wheel, scrollbar and keys](../../../features/plugin/tui/pointer.feature#L415) | 14 · wrong range |

### prune.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| P34-changed | [Prune refuses a new orphan after a dry run](../../../features/plugin/tui/prune.feature#L399) | 16 · missing prune refusal |
| D09-P | [Prune reports saved data it could not delete](../../../features/plugin/tui/prune.feature#L486) | 21 · missing cleanup warning |

### reinstall.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| R31-form | [The form of a reinstall opens on Keep data and says what happens without it](../../../features/plugin/tui/reinstall.feature#L6) | 22 · lost omission |
| R33-moves | [Reinstall names both versions and what it left out](../../../features/plugin/tui/reinstall.feature#L175) | 10 · lost versions |
| R34-long | [Reinstall keeps the action visible while the user pages through omissions](../../../features/plugin/tui/reinstall.feature#L412) | 17 · lost omission |
| R34-offer | [Reinstall asks again when the offered plugin loses another component](../../../features/plugin/tui/reinstall.feature#L212) | 25 · lost omission |
| D09-R | [Reinstall reports a saved data cleanup failure](../../../features/plugin/tui/reinstall.feature#L330) | 16 · missing cleanup warning |
| D09-B | [A bulk reinstall reports the plugin whose saved data may remain](../../../features/plugin/tui/reinstall.feature#L371) | 15 · missing cleanup warning |

### reload-now.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| V5-journey | [Several plugins work after a search, an install and Reload now](../../../features/plugin/tui/reload-now.feature#L199) | 15 · lost hidden count |

### remove-marketplace.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| RM5-warns | [Removing a marketplace asks again for a new dependent](../../../features/plugin/tui/remove-marketplace.feature#L100) | 18 · missing new dependent |
| RT2 | [A retained marketplace refreshes its holders after another change](../../../features/plugin/tui/remove-marketplace.feature#L547) | 17 · missing second holder |
| RM7-goes | [A marketplace whose catalog is broken can still go](../../../features/plugin/tui/remove-marketplace.feature#L707) | 14 · missing holder warning |
| D09-M | [A removed marketplace reports undeleted saved data](../../../features/plugin/tui/remove-marketplace.feature#L1222) | 20 · missing cleanup warning |
| DC3 | [Removal keeps its confirmation when only dependent order changes](../../../features/plugin/tui/remove-marketplace.feature#L1257) | 20 · lost result |

### retry.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| AU8 | [Autoupdate Retry keeps a scope that never started](../../../features/plugin/tui/retry.feature#L7) | 24 · lost result |
| Y2-install | [Retry installs in the scope and configuration of the first attempt](../../../features/plugin/tui/retry.feature#L225) | 14 · wrong scope |
| Y9-refused | [Retry repeats a fetch that failed before it named a plugin](../../../features/plugin/tui/retry.feature#L674) | 11 · lost result |
| V1-again | [A failed batch can be tried again from its message](../../../features/plugin/tui/retry.feature#L716) | 9 · wrong check |
| V2-rest | [Retry installs only the rest, with the choices of the first attempt](../../../features/plugin/tui/retry.feature#L791) | 19 · wrong layer |
| V3-other | [Retry leaves out what another Pi installed](../../../features/plugin/tui/retry.feature#L904) | 14 · changed sibling |
| V6-more | [Retry asks again when Partial would leave out more](../../../features/plugin/tui/retry.feature#L947) | 15 · lost omission |
| V7-hidden | [Retry asks again when only a hidden part of the source changed](../../../features/plugin/tui/retry.feature#L997) | 12 · wrong reason |
| V12-off | [Retry asks about a changed dependency that is disabled in the scope that the user chose](../../../features/plugin/tui/retry.feature#L1122) | 19 · wrong scope |
| V10-parts | [Retry keeps Partial for dependencies that leave out the same](../../../features/plugin/tui/retry.feature#L1174) | 18 · wrong reason |
| V11-hooks | [Retry installs nothing in part when one plugin would lose more](../../../features/plugin/tui/retry.feature#L1216) | 14 · false success |
| V14-open | [Retry asks again while another plugin of the attempt still needs Partial](../../../features/plugin/tui/retry.feature#L1371) | 15 · wrong check |
| V15-others | [Retry brings in no plugin that still needs Partial](../../../features/plugin/tui/retry.feature#L1428) | 15 · lost names |
| Y30-update | [Retry of an update repeats its scope, configuration and options](../../../features/plugin/tui/retry.feature#L1585) | 14 · lost option |
| Y36-confirm | [Retry asks before reinstalling without Keep data](../../../features/plugin/tui/retry.feature#L1648) | 13 · missing reinstall question |
| Y34-changed | [Retry of an update asks again when it would leave out more](../../../features/plugin/tui/retry.feature#L1738) | 18 · newer version |
| Y36-needs | [Retry of the last plugin shows the offer that needs Partial now](../../../features/plugin/tui/retry.feature#L1808) | 14 · older offer |
| AW2 | [Retry asks again when Local would undo the install](../../../features/plugin/tui/retry.feature#L2147) | 14 · missing Apply warning |

### selection.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| U5-empty | [Removing the last selected plugin leaves no install action](../../../features/plugin/tui/selection.feature#L5) | 15 · wrong selection |
| Q4-none | [A search without matches still offers the checked plugins](../../../features/plugin/tui/selection.feature#L234) | 12 · lost hidden count |
| Q5-market | [The page of a marketplace installs only its own plugins](../../../features/plugin/tui/selection.feature#L286) | 12 · wrong selection count |

### terminal.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| K4-59x20 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L36) · `["59","20"]` | 15 · lost focus |
| K4-60x19 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L36) · `["60","19"]` | 15 · lost focus |
| K4-59x19 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L36) · `["59","19"]` | 15 · lost focus |
| K5 | [A released key never confirms installation](../../../features/plugin/tui/terminal.feature#L110) | 13 · lost focus |

### text-editing.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| E-ctrl-a | [Ctrl+A moves to the start before Actions can open](../../../features/plugin/tui/text-editing.feature#L6) | 11 · wrong caret |

### uninstall.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| D09-U | [Uninstall names every removed plugin whose saved data may remain](../../../features/plugin/tui/uninstall.feature#L1375) | 17 · missing cleanup warning |
| DC1 | [Uninstall asks again for a new dependent](../../../features/plugin/tui/uninstall.feature#L1406) | 18 · missing new dependent |

### update-marketplace.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| MU6-auto-omissions | [A successful automatic update warns about every omitted component](../../../features/plugin/tui/update-marketplace.feature#L127) | 14 · lost result |
| MU5-moved | [A marketplace update names what happened to its plugins](../../../features/plugin/tui/update-marketplace.feature#L182) | 13 · lost plugin line |

### update.feature

| ID | Journey and example values | Assertion and fault |
| --- | --- | --- |
| U31-form | [The form of an update opens on Update, or on Partial when it is needed](../../../features/plugin/tui/update.feature#L6) | 18 · wrong neighbor |
| U32-unknown | [The form of an update opens without its source](../../../features/plugin/tui/update.feature#L81) | 15 · unexpected request |
| U33-info | [Info shows what an update brings](../../../features/plugin/tui/update.feature#L139) | 11 · lost omission |
| U41-same | [Info names what an update of the same version leaves out](../../../features/plugin/tui/update.feature#L198) | 12 · wrong reason |
| U46-option | [Info shows the new option of an update without requiring Partial](../../../features/plugin/tui/update.feature#L376) | 9 · false loss |
| U41-none | [Info names what an update of a plugin without a version leaves out](../../../features/plugin/tui/update.feature#L406) | 12 · lost omission |
| U34-same | [An update can bring new content under the same version](../../../features/plugin/tui/update.feature#L520) | 12 · missing skill |
| U35-current | [Update of a plugin that is up to date changes nothing](../../../features/plugin/tui/update.feature#L574) | 10 · false reload |
| U36-partial | [An update that leaves parts out needs Partial](../../../features/plugin/tui/update.feature#L651) | 13 · newer version |
| U38-moved | [An update asks again when it would leave out another part than its form showed](../../../features/plugin/tui/update.feature#L722) | 17 · newer version |
| U38-grown | [An update asks again when it would leave out one more part than its form showed](../../../features/plugin/tui/update.feature#L796) | 17 · newer version |
| U38-fewer | [An update that leaves out less than its form showed goes on](../../../features/plugin/tui/update.feature#L870) | 14 · lost versions |
| U38-unknown | [An update whose offer nobody could read asks before it leaves something out](../../../features/plugin/tui/update.feature#L925) | 15 · newer version |
| U38-disabled | [A disabled plugin records no loss that its form did not show](../../../features/plugin/tui/update.feature#L993) | 19 · newer version |
| U39-disabled | [Update of a disabled plugin records the version and installs nothing](../../../features/plugin/tui/update.feature#L1105) | 11 · false reload |
