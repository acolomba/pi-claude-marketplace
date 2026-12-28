# Phase 6 browser cases and evidence contract

This file records the cases of Bootstrap and of the commands that add, update, switch and remove a marketplace. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [06-CONTEXT.md](06-CONTEXT.md). What a new case needs is in [05-CASES.md](../05-installed-plugin-management/05-CASES.md) and in the execution contract of [06-01-PLAN.md](06-01-PLAN.md).

The letters are those of the inventory: BS for Bootstrap, AD for Add, MU for Update, AU for Autoupdate, RM for Remove, and MV for the page of a marketplace.

## Production feature files

| Feature | Cases |
| --- | --- |
| [bootstrap.feature](../../../features/plugin/tui/bootstrap.feature) | BS1, BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed, BS3, BS3-project, BS4-action, BS4-retry |
| [add-marketplace.feature](../../../features/plugin/tui/add-marketplace.feature) | AD1, AD2-cut, AD2-long, AD3, AD4-paste, AD4-text, AD5, AD6, AD6-retry, AD7-scope, AD7-search, AD8-same, AD8-local, AD9, AD10, AD11, AD12-blank, AD12-quote, AD12-home, AD12-dash, AD12-needed, AD12-closed, AD12-left |
| [marketplace.feature](../../../features/plugin/tui/marketplace.feature) | MV1-value, MV1, MV1-none, MV3, MJ1 |
| [remove-marketplace.feature](../../../features/plugin/tui/remove-marketplace.feature) | RM1, RM2, RM5-warns, RM5-refused, RM6, RM9 |
| [marketplace-autoupdate.feature](../../../features/plugin/tui/marketplace-autoupdate.feature) | AU1, AU1-left, AU2, AU3-now, AU3-already, AU4-scope, AU4-local, AU5, AU6 |
| [browse.feature](../../../features/plugin/tui/browse.feature) | E1, changed twice: Bootstrap, then the sentence that names both commands |
| [filters.feature](../../../features/plugin/tui/filters.feature), [pointer.feature](../../../features/plugin/tui/pointer.feature), [terminal.feature](../../../features/plugin/tui/terminal.feature) | 18 changed steps: the controls end with `Bootstrap ^B` |
| bootstrap, browse, filters, [fetch](../../../features/plugin/tui/fetch.feature) and [install-results](../../../features/plugin/tui/install-results.feature) | Changed by `Add marketplace ^N`: BS1, BS2-markets, BS3, BS3-project, E1, F1, F21, R15-gone, X16-gone. Marketplaces has the new control before Bootstrap, and an empty browser names it |
| [update-marketplace.feature](../../../features/plugin/tui/update-marketplace.feature) | MU1, MU2, MU3-all, MU3-user, MU4, MU4-kept, MU4-closed, MU5-moved, MU5-held, MU5-closed, MU6, MU7 |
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
| No message for `Enter a marketplace source.` | `askForSource` wraps `notify` and takes the message away again. The pin counts the question as a result, so its tab says `Messages (1)` | The question belongs to no operation. Pi says it as it says `Nothing left to retry.`, which is no message either |
| The plugins of a marketplace that Add declares | The field `published` of a fixture names folders with a marketplace that no scope has. `offerPublished` gives the pin their plugins when it adds the record, and `setup` writes the folders | The pin knows no plugin of a new marketplace. What a folder offers is a fact of the fixture |
| `source missing` for a folder that does not exist | The failure of a fixture has the field `isMistyped`. The pin fails as told, and `obstruct` does nothing in Pi | The typed folder alone makes the command fail |
| A refusal names the source already recorded for that name | `seedResult` uses the fixture's original source in the refusal | Another source can have the same name, even when it spells the same folder differently. The typed add refuses it. The user can compare the two sources. The recorded source is masked |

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
| MV1-value | `tools` is in Base and Local of User, and only Base says on. The page says `Autoupdate:  on (set in Base)` | `wrong value` |
| E1 | The empty browser has the control above its two rows of text | `lost row` |

BS2-left and BS2-closed run only in Pi, because an operation of the pin ends at once. Their routes go on after the end of the operation, and there both sides are compared. BS4 needs a second terminal writing the same scope. The pin has no shared store.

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

Each dependency list names three plugins at most, followed by `and N more`. The same rules apply to Bootstrap. After a fresh read finds the requested source in the chosen configuration, Retry reports the marketplace is already added in that scope. For Bootstrap any scope suffices and the result omits the scope. Neither runs a second command.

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
| AD12-needed (only Pi) | Add installs and names `lib@tools` and asks for reload. The pin has no pending dependencies | `lost result` |
| AD12-closed (only Pi) | The next browser has the dependency in Messages and asks for reload. The pin cannot hold a git response across a close | `lost notice` |
| AD12-left (only Pi) | The new form keeps its text, caret and choices when the answer arrives. The pin completes Add immediately | `lost focus` |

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

All 444 cases match at 60×20. The run has 445 matching folders because K10-refuse also reopens at the restored size. On Marketplaces, `Actions ^A` fits between `Add marketplace ^N` and `Bootstrap ^B` on the line below Scope. The control costs no extra list row. A declared marketplace has its switch just above Remove marketplace. The added action leaves the other rows in place. At 60 columns a long source adds Info before Update marketplace. The three scope choices and both configuration choices on Autoupdate each fit on one line. The last run at 61×21 had the 389 cases before Add. The controls took these places there.

| Page | Place of `Bootstrap ^B` | Effect |
| --- | --- | --- |
| Browse | A line of its own below Scope and Filters. With a filter set, Filters moves down and the control stands beside it | The list has one row fewer |
| Marketplaces | On a line of its own with `Add marketplace ^N`, below Scope | The list has one row fewer |
| Both, without any marketplace | The first line of the page. On Browse it has the marker, and on Marketplaces `Add marketplace ^N` stands before it with the marker | None |

## Autoupdate value

A field of Local wins over the same field of Base (LAYER-09). So the page takes the own value of Local, then that of Base, then the default for the name. An entry of Local without a value hides nothing. `browse.test.ts` has all 16 pairs of a file that has no entry, an entry without a value, on, and off, for `tools` and for the official name.

`MarketplaceEntry.layer` is one of `none`, `base`, `local` and `both`. The page and Info show the same name, scope, configurations, source and autoupdate value. Info keeps the full source. A missing declaration gets its own warning. A failed read gives only one of the five reasons from `narrowProbeError`. Available reads `unknown` while the installed names still come from that scope. A broken catalog keeps its actions.

The form for two declarations opens on the configuration that decides the current value, or Base for the default. The verb stays when the choice changes. A missing declaration closes the form. In the bulk form, each scope counts once per declared marketplace, by its effective value. Local only counts records with a Local declaration. The typed command for All also brings a differing Base into line when Local already has the requested value. That write leaves the effective count unchanged.

The result names the file for a choice and the scope for a twin with one declaration. When Local overrides a Base change or skip, the result ends with `Local keeps it off.` or `Local keeps it on.` A bulk change names one scope or both, with `(Local)` for Local only. An idempotent result says `already on` or `already off`. A failed Project stops User. A failed User follows the Project result. Retry repeats the command while a target still needs the requested value. A missing record or declaration has no Retry. No switch requires a reload.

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

The browser passes the set of plugin keys it showed and whether the question covered just one declaration. The typed command passes no expectation. Under the state lock, after checking the command's own refusals and before touching any plugin, the command refuses an additional key or a change from one declaration to the whole record. A narrower removal, fewer keys, a different order or different holders can proceed. The browser reads a fresh question on a changed preview.

### Ends and reference words

A saved full removal returns to the list and marks the successor, even if another terminal recreates the name before the list refreshes. Removing one of two declarations stays on the marketplace page, updates its counts and names the remaining declaration. An already absent record is reported as gone. A failure names its reason. The message names each uninstalled plugin and any kept workflow. A second offline read after saving names up to three enabled holders and a count for the rest. When that read fails, the message says what could not be checked.

The pin keeps its own command and layout. `wordRemoval` names the retaining configuration and adds the uninstalled keys to the message. It drops the pin's blanket dependency-retention and load-time disabling sentences. The browser names the actual retained plugins and explains that apply disables the affected ones. No comparison rule hides the Remove action.

### What stays and what Retry asks

RM3, RM4 and RM7 have no counterpart for these dependency and catalog decisions in the prototype. Their common routes compare the shared controls. For an automatically installed plugin that goes with its marketplace, `wordRemoval` supplies the unused dependency label from the fixture. On RM8 the reference offers the folder's catalog again on add. On RM8-twin it presents the single shared catalog of both records. On RM10 the reference fails once with the lock holder's explanation. The comparison recognizes both the removal form and its question when moving that failure to the marketplace page.

The saved result names the plugin that keeps the record and the holder that needs it. When no configuration declares the marketplace, the question explains that it removes what remains. If only needed dependencies remain, it names their holders and offers Cancel alone. A partial failure keeps the page, marks an error and names the uninstalled and failed plugins. Messages includes each failure and its causes. If some plugins went and the marketplace is still declared, it explains that apply installs them again. A successful uninstall sets the reload notice even when another uninstall failed.

A failure offers Open marketplace while the record exists in that scope. Retry also requires its original declaration if there was one. It reads the present record even when the source changed, asks with Cancel selected and takes a new answer. When the locked command finds a wider removal, new dependents or an unreadable index, the browser immediately reads the question again. The user can also reopen it from Messages.

A saved removal drops the record's pages, forms, Info and catalog as well as plugin pages with no remaining offer. A surviving offer renews the page. The current tab stays selected. Checks and excluded filters leave with the last record of the name. The marketplace search clears with the last record. An outside removal leaves the page text in place and its next action reports the missing marketplace.

## Paths without a scenario of their own

| Path | Case that proves the same code | Why that is enough |
| --- | --- | --- |
| A removal started by Retry ends after navigation or close | RM8-left and RM10-closed | The new question sends the same command through the same session as a first attempt |
| A Retry of Bootstrap ends after its message or its browser closed | BS2-left and BS2-closed | It starts the same command in the same session. `finish` gives the result to the session and moves no page, wherever the command started |
| A retry of a single marketplace ends after close | MU5-closed and MU4-closed | The last target uses the same named handler and the session receives one result |
| A switch ends after the browser closes | BS2-closed, MU5-closed and the two closed-browser switch tests | `finish` gives success or failure to the session. A switch has no loop or reload of its own |
| An update ends while a different page is open | MU7 and the browser tests for renewal | The browser refreshes the records of open pages and only leaves the form that started the operation |

## Inventory rows

The rows are those of [06-RESEARCH.md](06-RESEARCH.md), "Inventory of prototype behavior". The third column names the plan that owns the row. The plan that finishes a row fills its last cell.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| BS1 | An empty Browse starts on `Bootstrap ^B`. Enter opens its page | 06-01 | BS1, and E1 for both commands that open the browser |
| BS2 | The page says what it downloads. It adds, returns, and Browse shows the offers | 06-01 | BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed |
| BS3 | It shows on both tabs while no scope has the marketplace, and not when only Project has it | 06-01 | BS3, BS3-project |
| BS4 | It arrived meanwhile: action and Retry say so and add nothing | 06-03 | BS4-action, BS4-retry |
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
| AD12 | A waiting dependency is named, reload due. Blanks, quotes, `~`, `--` in a source | 06-03 | AD12-needed, AD12-closed, AD12-left, AD12-blank, AD12-quote, AD12-home, AD12-dash |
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
| MV2 | All actions of the page, packed at 60×20 | 06-06 the packed page, 06-08 the route Q1-box | RM9 |
| MV3 | The page of an unreadable catalog | 06-05 | MV3 |
| MV4 | A resize keeps the marked action | 06-08 | |
