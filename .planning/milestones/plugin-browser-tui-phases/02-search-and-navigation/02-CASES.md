# Phase 2 browser cases and evidence contract

This file records the cases of search, filters, the pointer, scrolling and Info. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. A case takes the ID of the first inventory row that it proves. The inventory is in [02-RESEARCH.md](02-RESEARCH.md).

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`.

## Production feature files

| Feature | Cases |
| --- | --- |
| [view-state.feature](../../../features/plugin/tui/view-state.feature) | N13, N19 |
| [search.feature](../../../features/plugin/tui/search.feature) | S1, S2, S3, S4, S6, S9, S11, S20, S20-long, S24, N3, N9, N14, N18, P8 |
| [text-editing.feature](../../../features/plugin/tui/text-editing.feature) | T2, T6, T10, T11, T12, T14, T15, T16, T17 |
| [filters.feature](../../../features/plugin/tui/filters.feature) | F1, F8, F9, F12, F15, F19, F20, F21, N12, N17, N20 |
| [pointer.feature](../../../features/plugin/tui/pointer.feature) | P1, P2, P5, P6, P7, P7-notice, P9, P15, P15-mixed, P18 |
| [plugin-info.feature](../../../features/plugin/tui/plugin-info.feature) | D6, D7, D8, D9, D9-variables, D9-state, D9-disable, D10, D11 |
| [terminal.feature](../../../features/plugin/tui/terminal.feature) | L5, L6 |

Two older scenarios show the sentence of F20 for an empty Browse since Filters ships: "A shared marketplace keeps each scope's installation and availability" in browse.feature (C3) and "A project installation uses a user marketplace only when the project lacks it" in install-scope.feature. Their other steps did not change.

## View state

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| N13 | An install keeps the list on the plugin that took its place | Project `tools` offers `lib-01` to `lib-08`. Down twice, then Enter three times installs `lib-03`. Escape returns to Browse with the marker on `lib-04`. End and Enter three times installs `lib-08`. Escape puts the marker on `lib-07`. Pi also checks both declarations and records. |
| N19 | Moving down stops at the last plugin | The same eight plugins. End marks `lib-08`. Down changes nothing, and `lib-08` keeps the marker. |

Eight rows fit on both sides at 60 by 20. A longer root list cannot match at 60 and 61 columns before Bootstrap ships, because `Bootstrap ^B` has its own row there and Pi shows one more plugin.

## Search

Unless a row says otherwise, Project `tools` offers the plugins. A caret is written as a bar before its inverse cell. "Pi only" marks a part that the comparison leaves out, and only Cucumber in Pi proves it.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| S1 | A quoted search lists the same plugins in the same order as the search command | `lint` has the display name `Code Review`. `app` and `lib` have it in their descriptions. `"code review"` lists lint, app. Without quotes the list is lint, app, lib. Pi only: the typed search command prints lint, app. |
| S2 | Each tab keeps its own search | `app` is installed. Browse keeps `li` and Installed keeps `app` through Tab, Shift+Tab and Tab. |
| S3 | A marketplace search matches the name and the source it shows | The stored source of `tools` has credentials, and User `extras` is a second marketplace. `example` finds `tools` by its shown source, `extr` finds `extras`, and `demo` finds nothing. |
| S4 | A marketplace catalog starts each visit without a search | Browse has `lint`. The catalog is searched for `app`, left and opened again without a search. Tab and Shift+Tab in the catalog change nothing. Browse still has `lint`. |
| S6 | An empty tab has no search field | Nothing is installed. Installed shows its sentence without a field. Typing `app` changes nothing. |
| S9 | A slash starts an empty search and Up returns to the current one | After `app` and Enter, Up shows `app\|` and Up again changes nothing. Down returns to the row. `/` shows `\|Search plugins…` over all rows. |
| S11 | Typing and Enter in one write open the best match | `app` says `Runs before lint.`, so it matches too, but `lint` ranks first. `lint` and two Enters open the page of `lint`. Pi only: all keys arrive in one write. |
| S20 | A search without a match names what is empty | `zzz` in Browse, Installed, Marketplaces and a catalog shows the sentence of that list. After Enter there is no marker, and Enter and Space do nothing. |
| S20-long | A long search without a match keeps the hints on the screen | At 60 by 20 a paste of 80 numbered words fills the search of the catalog. The sentence takes the eleven free rows, up to `word-053`, and the hints stay below it. |
| S24 | Uninstalling the last plugin clears the search of the installed list | Installed has `app` as its search and its one record. After Uninstall the tab has no field. After an install of `lint` its field is empty. |
| N3 | An empty search field passes the tab keys to the tabs | Right, Left, Tab and Shift+Tab leave an empty field for the next tab. With `li`, Left and Right move the caret and Tab does nothing. Pi only: both ends of the tab strip wrap, because the pin has three more tabs. |
| N9 | Escape clears the search before it closes the browser | From a field with text, Escape clears it, leaves it and closes. From a committed search with the marker on `lint`, Escape clears it with the marker still on `lint`, then closes. |
| N14 | A resize keeps the search text and the caret | `lint`, then Left. At 60 by 20 and again at 120 by 40 the field shows `lin\|t` over the same row. |
| N18 | A question mark on a list starts no search | `a? i1`, one key at a time, is text in a field. During Phase 2 only the pin opened Help on `?` from a list. Since Phase 8 both open Help and Esc restores the selected plugin. |
| P8 | A long catalog shows a scrollbar and reaches its last plugin | The catalog has 40 numbered plugins. End reaches `lib-40` with the thumb at the bottom. A search for `lib-40` leaves one row and no scrollbar. |

The comparison of S20-long pastes 400 words, because 80 words fit in a large terminal. Like the pin, Pi puts no mark where the sentence is cut. In Filters a sentence that does not fit below the choices is out of view, on the pin and in Pi, and the hints stay there too.

The comparison sends the text and each Enter as separate events, because the pin acts on the items of its last frame.

A long root list cannot match at 60 and 61 columns while Pi has no `Bootstrap ^B`. The pin draws it on a second row of controls there, so Pi has one more row for plugins. In the comparison case P8 only `lib-01` to `lib-07` and `lib-40` can be installed, so Browse fits on both sides. The other 32 plugins have no files, and the catalog lists them as unavailable. The Cucumber scenario keeps all 40 available.

Marketplace search in Pi takes quotes as the search command does. The pin takes them as text. No comparison case types a quote there, so no frame shows this difference. It is a decision to revisit in [02-02-SUMMARY.md](02-02-SUMMARY.md).

### Fault runs

Each fault changes what the result step reads, after the real keys. Production stays as it is.

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| S1 | 9 | ignored query | `lib` is back in the quoted result |
| S2 | 18 | ignored query | `formatter` is back in the search of Browse |
| S3 | 20 | ignored query | `tools` is back although `demo` is only in its hidden source |
| S4 | 17 | order | `lint` stands before `app` in the second visit |
| S6 | 9 | unexpected field | The empty tab has a field |
| S9 | 20 | wrong caret | `S\|earch plugins…` |
| S11 | 6 | stale offer | The page shows version 2.0.0 |
| S20 | 7 | ignored query | `lint` is back above the sentence |
| S20-long | 9 | lost hints | The last two rows of the screen are empty |
| S24 | 11 | unexpected field | The emptied tab still has a field |
| N3 | 9 | lost focus | No row of Installed has the marker |
| N9 | 19 | lost row | `app` is missing after the search was cleared |
| N14 | 9 | wrong caret | `lint\|` |
| N18 | 6 | wrong caret | The caret is one cell too far to the right |
| P8 | 9 | lost focus | `lib-40` has no marker |

S6 passed in Pi before search existed, so its fault run is its red proof.

## Text editing

Project `tools` offers `app` and `lint`. A caret is written as a bar before its inverse cell.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| T10 | A cut is restored in another search field | `app` is installed and says `Runs before lint.` Browse has `lint`. Ctrl+U empties the field, and the hints name Ctrl+Y. On the list of Installed, Ctrl+Y changes nothing. In its field it shows `lint\|` and finds `app`. |
| T6 | Word cuts join in reading order | `one two three`, then Ctrl+W twice, leaves `one \|`. Ctrl+Y brings back `two three`. Home and Alt+D twice leave `\| three`, and Ctrl+Y gives `one two\| three`. A Ctrl+S between two more Ctrl+W ends the chain, so Ctrl+Y restores only the last cut, `one \| three`. |
| T11 | Alt+Y steps through older cuts | `lint` and then `app` are cut. Ctrl+Y shows `app\|`, Alt+Y `lint\|` with its row, and a second Alt+Y `app\|`. After Left, Alt+Y changes nothing. |
| T2 | Home, End and word keys move the caret | In the catalog of `tools`, with `code review app`: Home, Ctrl+Right, End, Ctrl+A, Alt+F, Ctrl+E, Alt+B, Ctrl+B, Ctrl+F and Delete, each with its caret position. |
| T16 | Wide and combined characters stay whole in a search | `東京` and a decomposed `é`, one key at a time. Left stands before the letter with its mark. Backspace removes `京`. Delete removes the letter with its mark. |
| T17 | A long search keeps its caret in view | At 60 columns, a text of 70 characters shows an ellipsis at the left and the caret at the end. After Home the ellipsis stands at the right. |
| T14 | A pasted search never submits | The list has the search `li`. A paste of a line ending alone changes nothing. A paste of `app` with a line ending shows `app\|` over its row, and no page opens. After Left, a second paste gives `apli\|p`. Pi only: both scopes' files are unchanged. |
| T15 | A paste with a control character is ignored | A paste of `li`, a bell and `nt` changes nothing, on a list and in a field with `ap\|p`. Pi only: both scopes' files are unchanged. |
| T12 | A reopened browser has no earlier cuts | `lint` is cut, and the hints name Ctrl+Y. After Interrupt and a new `/claude:plugin browse`, Ctrl+Y changes nothing in a field with `app`, and the hints do not name it. |

The prototype gives Ctrl+B to Bootstrap on Browse and Marketplaces, Ctrl+A to Actions on Installed and Marketplaces, and Ctrl+F to Filters on Browse. T2 presses these keys in a catalog, where no control owns them. In Pi, Ctrl+F opens Filters from the field of Browse and moves the caret in every other field.

At 80 and 100 columns the text of T17 fits, so only the frames at 60 columns show the ellipsis.

### Fault runs

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| T10 | 15 | lost cut | `\|`, without `lint` |
| T6 | 16 | lost cut | `\| three`, without `one two` |
| T11 | 13 | lost cut | `\|`, without `lint` |
| T2 | 10 | wrong caret | `code \|review app` |
| T16 | 8 | wrong caret | `東京é\|` |
| T17 | 6 | wrong caret | The caret is one cell too far to the right |
| T14 | 12 | submitted paste | `app` without a caret, and the marker on a row |
| T15 | 12 | unwanted text | `aplint\|p` |
| T12 | 13 | unwanted text | `applint\|` |

T15 passed in Pi before paste existed, so its fault run is its red proof.

## Scope and Filters

`tools` is in the project scope and `extras` in the user scope, unless a row says otherwise.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| F1 | Each tab keeps its own scope | `tools` offers `app` and `lint`, `extras` offers `lib`, and `app` is installed. Ctrl+S on Browse leaves `lint`. Installed and Marketplaces still show All. Back on Browse, Project is still chosen. Ctrl+S twice shows User and then All. |
| N12 | A scope change keeps the cursor on its plugin | `tools` offers `formatter` and `lint`, `extras` offers `app` and `lib`. From `lint`, the last row, Ctrl+S keeps the marker on `lint`. Pi only: the next Ctrl+S hides `lint`, and the marker goes to `lib`, the row in its place. |
| F21 | An empty scope names the other scope | Only `tools` exists. The User scope of Browse and of Marketplaces says so and names Ctrl+S. A search without a match in the Project scope of Marketplaces names that scope. |
| F8 | Filters opens from the list and from the search field | `tools` offers `app`, `lib` and `lint`. Ctrl+F on `lint` marks Installed, and Escape returns to `lint`. Up opens the field and Down leaves it. Ctrl+F in a field with `li` opens Filters too, and Escape returns to the list with `li`. |
| F9 | Status filters choose which plugins Browse shows | One plugin of each status. Browse starts with partial, remote and available. After Installed and Unavailable are checked, it shows all five and `Filters (2) ^F`. At 60 columns that control has its own row. No git request is sent. |
| F12 | A marketplace in both scopes has one checkbox | `extras` is in Project, `tools` in both scopes. The checklist has `[x] tools [project, user]`. Without its check, only `lib` of `extras` is left. |
| F15 | Bulk choices act on every marketplace during a search | Both marketplaces are in Project. With the search `tools`, Clear also unchecks `extras`, and the marker goes to Select all. `zzz` leaves the statuses and one sentence, and Enter goes to Installed. |
| F19 | Clearing a zero-match filter restores the choices and the row | With the search `li`, Clear empties Browse, and the sentence names the filters. Select all brings back `lib` and `lint`, with the search. Pi only: from `lint` the marker returns to `lint`. |
| F20 | A catalog with nothing to install points to Filters | The only plugin is installed. The sentence and the hint name Ctrl+F. With Installed checked, Browse shows it. |
| N17 | Interrupt closes the browser from a search and from Filters | Ctrl+C in a field, on the list and in Filters. Each new browser starts on `app`. |
| N20 | A reopened browser starts with its first view | A search, a scope and a filter are gone after Interrupt and a new `/claude:plugin browse`. |

The pin gives a marketplace in both scopes one entry per plugin, and Pi one per scope. For F12 the fixture of the pin has one entry per record.

In the comparison, F9 leaves out the resize. Its matrix has the frames at 60 columns.

### Fault runs

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| F1 | 13 | ignored scope | `lib` of User is back in Project |
| N12 | 11 | lost focus | `lib` has no marker |
| F21 | 6 | ignored scope | `app` of Project is back in User |
| F8 | 12 | lost focus | Installed has no marker |
| F9 | 15 | wrong count | `Filters (1) ^F` |
| F12 | 15 | wrong count | `Filters (0) ^F` |
| F15 | 19 | lost focus | Select all has no marker |
| F19 | 22 | lost focus | `lint` has no marker |
| F20 | 6 | lost row | The sentence is missing |
| N17 | 17 | lingering overlay | The browser is still open |
| N20 | 18 | lost row | `app` is missing |

## Pointer, wheel and paging

Cucumber sends the mouse reports of a real terminal to Pi. A click is a press and a release on one cell. Project `tools` offers the plugins, unless a row says otherwise.

| ID | Scenario title | Initial facts, input and observable result |
| --- | --- | --- |
| P1 | A click focuses a plugin and a second click opens it | `tools` offers `app`, `lib` and `lint`. With `li` in the field, a click marks `lint`, ends the typing and keeps the search. A second click opens its page. Pi only: the middle button, the right button and bare motion change nothing. |
| P2 | A canceled press never uninstalls | `app` is installed, and the removal question is open. After a press on Uninstall, a drag to Cancel, a wheel step, a key or a new size takes the press back, and so does a release on Cancel. The files of both scopes do not change. Pi only: the new size, a terminal that is too small, the file comparison and, last, a plain click that does uninstall. |
| P5 | A checkbox and its row are separate targets | `tools` is in the user scope and `extras` in the project scope. A click chooses User. A press on one option and a release on another choose nothing. In Filters a click on a label marks its row, the next one checks it, and a click on a box checks it at once. Pi only: a click on the word Scope does nothing. |
| P6 | A click on the search field starts typing at the end | `lint` is committed. A click opens the field with the caret after the text. After a cut, a click on the field changes nothing, so the next cut joins the first, and Ctrl+Y restores `lint app`. |
| P7 | Titles, menus, choices and buttons take clicks | `app` is installed and `lint` is available. Clicks use a tab, both arrows of the compact strip, Filters, two page titles, the rows of a menu, `( ) Local` and Cancel. Pi only: a click on Browse from a nested page, and from Filters with a committed search, which stays. |
| P7-notice | A click works while an install notice of two rows shows | `app` has a description and an agent, and pi-subagents is not loaded. After the install at 60 by 20, the notice takes two rows. The press clears it, and the release still finds Uninstall and marks it. Pi only from the notice on, because the pin has no companion probe. |
| P9 | The scrollbar and the wheel move a long catalog | The catalog has 40 plugins and shows 13. An arrow cell and a wheel step move one row. The marker moves only when its row leaves the view. The thumb reaches both ends. A press on the middle of the track jumps there and marks the first visible row. |
| P15 | Page keys reach the first and the last plugin | Browse has 40 plugins and shows 14. PgDn shows 1–14, 15–28 and 27–40 and then marks `lib-40`. PgUp goes back to `lib-01`. A search with ten matches shows no page hint. |
| P15-mixed | Page keys leave out no plugin where only some have a description | Browse has 60 plugins, and `lib-21` to `lib-40` have a description, which takes a row. PgDn shows 1–14, 15–24, 25–31, 32–38, 39–50 and 47–60, and PgUp shows 37–46, 30–36, 23–29, 11–22 and 1–14. Pi only from the first PgDn, because the pin leaves out plugins there. |
| P18 | Long Info scrolls by wheel, scrollbar and keys | The description has 100 numbered words. At 60 by 20 the Info page scrolls by wheel, arrow cell, thumb and page keys. Pi only: in the install form the wheel and the page keys scroll the Info and leave the marker on Install. |

One route runs at six sizes, so a pointer event of the comparison names its target. The comparison finds that target in the last frame of the side that gets the report, and checks the report against the saved frame afterwards. A target that is missing or stands twice fails the case before a report is sent.

P9 and P15 use the catalog of P8, where only eight plugins can be installed, so that Browse fits on both sides at 60 and 61 columns. P15 has the page keys in that catalog and not in Browse for the same reason. In the catalog of P15-mixed, `lib-01` to `lib-04` can be installed and have a description, and the other 36 plugins have no files. Its two PgDn start with the marker on the first row of a page, where the pin leaves out no plugin, so the comparison shows a list of mixed heights at every size. P18 has 500 words there, so the text is too long for 120 by 40 too. The comparison of P7-notice installs a plugin without an agent, so its notice takes one row, and clicks Uninstall. P2 turns the wheel up in the comparison, so it changes nothing also where the question does not fit.

### Fault runs

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| P1 | 12 | lost focus | `lint` has no marker |
| P2 | 13 | write on cancel | `claude-plugins.json` of the project scope has other bytes |
| P5 | 20 | lost focus | Unavailable has no marker |
| P6 | 17 | lost cut | The field is empty |
| P7 | 38 | lost focus | `lint` has no marker |
| P7-notice | 12 | lost focus | Uninstall has no marker |
| P9 | 21 | wrong range | 28–39 of 40 |
| P15 | 12 | wrong range | 27–39 of 40 |
| P15-mixed | 10 | wrong range | 15–23 of 60 |
| P18 | 14 | wrong range | 13–23 of 24 |

## Rows and Info

Project `tools` offers the plugins. Info shows its facts in this order: identity, version, status, description, supported kinds, left-out hooks and servers, reasons, notes, companions, what each MCP server lacks, dependencies, and the sentence about a remote or an unavailable plugin. In D6, D7, D9-variables, D9-state, D9-disable and D11 Pi also runs `/claude:plugin info` for the same plugin and checks every field of its result.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| D6 | Info shows which components Pi leaves out | `app` has a skill, a hook on `Notification` and the server `live` over `ws`. The page names the hook and the server as unsupported. Info says that Skills are supported, gives the hook and the server a line of their own, and lists both reasons. Runs with each MCP implementation. |
| D7 | Info names the reasons of an unavailable plugin | The files of `lib` are gone. Its page says `source missing`, and Info adds that Partial cannot override the result. |
| D8 | Info names the options that are not set | `app` has a required option `token` without a default. Info says so in one line, without a second line for the reason. |
| D9 | Info marks a companion extension that is not loaded | `app` has an agent, and pi-subagents is not loaded. Info and the install form say that it is a runtime requirement and that the installation can proceed. The install then succeeds. |
| D9-variables | Info names the variables that a server does not get | The server `api` of `app` reads `ANTHROPIC_API_KEY` and `PI_CM_UNSET_TOKEN` in its headers. Info and the install form name the second as not set and the first as a credential that the server never gets. Runs with each MCP implementation. |
| D9-state | Info names the state of an installed server (BLT-05) | The address of the server reads `PI_CM_UNSET_PORT`, which is not set, so Pi's built-in MCP refuses the server. Info of the installed plugin says `not loaded` and names the variable. Runs with the built-in MCP only, because pi-mcp-adapter asks a question about the server that covers the editor. |
| D9-disable | Disabling a plugin takes the state of its server out of Info (BLT-05) | The same plugin, with a server named `web`. Info says `not loaded`. After Disable, Info keeps the line about the variable and has no state, as the typed command. Built-in MCP only, as D9-state. |
| D10 | Info lists the declared dependencies | `app` depends on `lint` and `lib`. Info lists both addresses. |
| D11 | Info of a plugin that was not fetched says what is unknown | `lib` and `lint` have GitHub sources. Info says that their compatibility is unknown, names no kind as supported, and lists the dependency that the catalog gives `lint`. Pi only: the git host receives no request. |

The comparison of D9-variables leaves out the install form, because the pin's Partial and Map model took rows there until Phase 4. Both rows are in Pi since 2026-12-25. The form is still left out, because the pin names the MCP implementation there (PBC-04). The shared scenario checks the lines of the form on both sides.

Until Phase 4 Pi hid `Install` on the page of a partial or a remote plugin, and the pin got one more `End`. Since 2026-12-25 both sides open the page on `Install`, and the rule is gone. The proofs are H1-partial and J1-remote in [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md).

Until Phase 4 the pin gave two rows of a short install form to Partial and Map model, and the comparison filled them with the next two lines of the pin's own text. The rule is gone since 2026-12-25. Both forms have the rows, and H4-long in [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md) compares them at 60 by 20.

### Facts of the typed command

`/claude:plugin info` prints a `PluginInfoRow`, with one `McpServerSummaryEntry` for each MCP server. Info reads the same row. Each field of the two types is here, with its place in Info or the reason why it has none. The prefix `mcp.` marks a field of a server.

| Field | Place in Info, or the reason |
| --- | --- |
| `status` | `Status:`, from the row of the list. The list also tells an upgradable plugin from an installed one. For a `failed` row the page shows the printed text of the command in place of Info |
| `name` | First line |
| `version` | `Version:`, from the row of the list, which follows the same version rule. `unknown` when there is none |
| `scope` | First line, in brackets |
| `description` | Its own line, or `No description provided.` |
| `reasons` | One line for each, after `⊘`. Two are dropped: `options not set` when a note names the options, and `installs disabled` for an installed plugin, where it belongs to an offer for another scope |
| `notes` | One line for each |
| `clone` | No place. Only `info --fetch` clones, and Fetch comes in Phase 3 |
| `marketplaceSubject` | No place. It is never on the row of a plugin, and the command never prints it |
| `componentsResolved` | No line of its own. When it is false, a reason or the sentence about unknown compatibility says why no kind is listed |
| `components` | One line for each kind, `<kind> · supported`, and one line for each hook and server that Pi leaves out. The next six rows give the parts |
| `agents` | The kind only, as on the pin. The typed command lists every name |
| `commands` | The kind only, as on the pin. The typed command lists every name |
| `hooks` | The kind, and each hook that Pi leaves out with its event and matcher. The typed command lists every hook |
| `mcp` | The kind, and the lines of the `mcp.` rows below |
| `skills` | The kind only, as on the pin. The typed command lists every name |
| `workflows` | The kind only, as on the pin. The typed command lists every name |
| `requires` | `Requires <companion>` for a loaded companion, and the sentence about a runtime requirement for a missing one |
| `dependencies` | `Dependencies:` |
| `mcp.name` | In each line about the server. A healthy server needs nothing from the user, so only its kind is there |
| `mcp.registeredName` | No place. Info uses the name that the plugin gives the server, as the pin does |
| `mcp.unsupportedFeature` | The line of the left-out server, after the dash |
| `mcp.unsetVariables` | `Runtime: MCP server: <server> · variables not set: <names>` |
| `mcp.withheldVariables` | `Runtime: MCP server: <server> · credentials it never gets: <names>` |
| `mcp.status` | `Runtime: MCP server: <server> · <state>`, in the words of the typed command. `connected` and `cached, connects on first use` give no line, because the server is healthy |
| Autoupdate setting, in the header of the command | Not a fact about the plugin. The page of its marketplace has it as `Autoupdate:` |

### Fault runs

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| D6 | 12 | false support | `Hook: Notification · supported` and `MCP server: live · supported` |
| D7 | 11 | missing fact | Info without `⊘ source missing` |
| D8 | 10 | missing fact | Info without the line about `token` |
| D9 | 7 | missing fact | Info without the line about pi-subagents |
| D9-variables | 8 | missing fact | Info without the two lines about variables |
| D9-state | 9 | missing fact | Info without the state and the variable of the server |
| D9-disable | 13 | stale state | Info with `Runtime: MCP server: web · not loaded` for the disabled plugin |
| D10 | 9 | missing fact | Info without its dependencies |
| D11 | 9 | false support | `Skills · supported` in place of the sentence about unknown compatibility |

## Small and plain terminals

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| L6 | A small terminal keeps the search until it grows again | `lint` finds `lint` and `app`, then Left. At 59 by 20 only the resize text shows, and `x`, Enter and a click change nothing. The click lands where the hidden Scope row has its Project option. Back at 60 by 20 the field shows `lin\|t` over the same two rows and All is still chosen. Enter and Down mark `app`. At 60 by 19 Enter changes nothing, and back at 60 by 20 `app` is still marked. Pi only: the files of both scopes are unchanged. |
| L5 | A terminal without inverse styling marks the active field | `lint` is typed. The marker stands on the field, after Enter on the row, and in the install form on Install and, after Home, on the choice of a configuration. No caret is drawn, as on the pin. |

L6 brings its own small terminal at every size of the comparison, as the K4 cases do. Its second shrink, 60 by 19, is part of every other case at 60 columns.

Both scenarios passed in Pi at once, because their parts existed, so their fault runs are their red proof. Two more checks prove that L6 sees a hidden action. Without the guard for keys, the scenario fails. Without the two guards for the pointer, it fails because Project is chosen. Both changes were made by hand and taken back.

In a terminal without inverse styling, the full tab strip from 80 columns does not show which tab is open, in Pi as on the pin. The list below it does.

### Fault runs

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| L6 | 19 | wrong caret | `lint\|` |
| L5 | 11 | lost focus | `lint` has no marker |

## Inventory rows

"Unit" means a test in `test/edge/browser/`. A case proves its row with its scenario, its fault run and its frames.

| Inventory row | Proved by |
| --- | --- |
| S1, S7 | Case S1. |
| S2, S22 | Case S2. |
| S3 | Case S3. |
| S4, S23 | Case S4. |
| S6 | Case S6. |
| S9 | Case S9. Unit in `plugin-browser.test.ts`, titled `TUI-S34`: a second `/` is text in the field. |
| S10, S18 | Case S9. |
| S11 | Cases S1 and S11. |
| S12, S13, S14 | Case S1. Unit in `browser-list.test.ts`, titled `D-PBT-07`. |
| S15 | Case P8 reaches the last of 40 plugins. |
| S16 | Case S3. Unit in `browser-list.test.ts`, titled `TUI-S101`. |
| S17 | Enter in cases S1 and S11, Down in case S9. Cases F8 and F15 for Filters. |
| S19 | Cases S2 and S9. |
| S20 | Cases S20 and S20-long. Unit in `plugin-browser.test.ts`, titled `PBN-08`: a search of many rows in all five lists. |
| S24 | Case S24. Unit in `plugin-browser.test.ts`, titled `TUI-S113`. |
| S8, T14 | Case T14. Unit in `text-editor.test.ts` and `plugin-browser.test.ts`, titled `TUI-S111`. |
| T1 | Cases T2 and T16. Unit in `text-editor.test.ts`, the table of key forms. |
| T2, T4 | Case T2. Unit in the same table. |
| T3 | Unit in the same table, titled `TUI-S96`, `TUI-S97` and `TUI-S98`. It has each sequence, with each modifier. |
| T5 | Cases T2 and T16. Unit in the same table. |
| T6, T7 | Case T6. Unit in the same table. |
| T8 | Case T10 for Ctrl+U. Unit in the same table for both keys. |
| T9 | Case T6. Unit in `text-editor.test.ts`: cuts in opposite directions, and each key that ends a chain. |
| T10 | Case T10. Unit in `plugin-browser.test.ts`, titled `TUI-S92`. |
| T11 | Case T11. Unit in `text-editor.test.ts` and in `plugin-browser.test.ts`, titled `TUI-S94`. |
| T12 | Case T12. Unit in `text-editor.test.ts`: the eleventh cut drops the oldest. |
| T13 | Case P6. Unit in `plugin-browser.test.ts` and `text-editor.test.ts`, titled `TUI-S96`. |
| T15 | Case T15. Unit in `text-editor.test.ts`: `typedText` refuses a tab, a bell, an escape code, a C1 control and an inner line ending. |
| T16 | Case T16. Unit in `text-editor.test.ts`: a lone mark, and a restored mark that joins its neighbor. |
| T17 | Case T17. Unit in `text-editor.test.ts`: a paste of 200 wide characters. |
| T18 | Cases S9 and N9. |
| T19 | Case K5. Unit in `plugin-browser.test.ts`, "keeps feedback through undersized frames and a release key". The guard in `handleInput` stands before the field and the list. |
| T20 | Case N18. |
| N1, N3, N4 | Case N3. Unit in `plugin-browser.test.ts`, titled `TUI-S47`. |
| N2 | Case S2. |
| N5 | Case S4. |
| N6 | Case P7: tabs of the full strip and both arrows of the compact one. |
| N7 | Case N3. |
| N9, N11 | Case N9. |
| N10 | Cases S9 and N9. |
| N14 | Case N14. Unit in `plugin-browser.test.ts`, "keeps the text, the caret and the row through a frame that is too small". |
| N15 | The frames of all 14 search cases. The marker is on the field or on a row, never on both. |
| N16 | Cases S6 and S20. |
| N18 | Case N18. |
| F1, F4, F5 | Case F1. Unit in `plugin-browser.test.ts`, titled `TUI-S40`: nested pages and a tab without records. |
| F2 | Case F1. Unit in `plugin-browser.test.ts`, titled `TUI-S32`: the list and a field. |
| F3 | Cases F1 and F21 for the keys. Case P5 for a click on each option. |
| F6, F8 | Case F8. Case P5 for the click on Filters. |
| F7 | Cases F9 and F12. Unit in `browser-list.test.ts`: the count of each kind of change. |
| F9, F10 | Case F9. Unit in `browser-list.test.ts`, titled `PBC-03`: each status alone. |
| F11 | Cases F9 and F15 for the keys. Case P5 for the pointer. |
| F12, F13 | Case F12. Unit in `browser-list.test.ts`, titled `TUI-S101`: the search of the checklist. |
| F14, F15, F16 | Case F15. Unit in `browser-list.test.ts`, titled `TUI-S40`: the rows that the cursor skips. |
| F17 | Case P7, in Pi only: a click on Browse leaves Filters, and its search is still there on the next visit. Unit in `plugin-browser.test.ts`, "a click on a tab leaves the pages above it and keeps the searches". |
| F18 | Cases F8 and F19. |
| F19, F20, F21 | The cases of the same name. Unit in `browser-list.test.ts`, titled `TUI-S27`: every sentence. |
| F22 | Unit in `plugin-browser.test.ts`, "a marketplace that a refresh adds starts checked". |
| N12, N17, N20 | The cases of the same name. |
| S5 | Case F15. Unit in `browser-list.test.ts`, titled `TUI-S101`. |
| S21 | Case F21. Unit in `browser-list.test.ts`, titled `TUI-S27`. |
| D1, D2 | The rows of cases F9, P8 and I1 at 60 to 120 columns. Unit in `plugin-browser.test.ts`, titled `PBN-08`: 60, 61 and 62 columns. |
| D3 | Cases S3 and M1 at 60 to 120 columns. |
| D4 | Cases F9 and F20. Unit in `plugin-browser.test.ts`: a shown installed or unavailable plugin opens the same page from Browse as from its catalog. |
| D5 | Cases D6 to D11. Unit in `info-rows.test.ts`: a plugin without a version and one without a description. |
| D6 | Case D6 with both MCP implementations. Unit in `info-rows.test.ts`: a kind with kept and left-out entries, and hooks that nobody checked. |
| D7 | Cases D6 and D7. Unit in `info-rows.test.ts`: `installs disabled` before and after an install, and `source missing` on a disabled plugin. |
| D8 | Case D8. Unit in `info-rows.test.ts`: the note about one option, the note about several, and no note. |
| D9 | Cases D9, D9-variables, D9-state and D9-disable. Unit in `info-rows.test.ts`: missing companions stand before the loaded one, and each state and variable of a server has its line. Unit in `plugin-browser.test.ts`, titled `PBC-04`: Info after Disable, Enable and Install. |
| D10 | Case D10. Unit in `info-rows.test.ts`: an available and an unavailable plugin, and an empty list. |
| D11 | Case D11. Unit in `plugin-browser.test.ts`, titled `PBC-04`: opening Info runs the offline info command alone. |
| D12 | Unit in `plugin-browser.test.ts`, titled `PBC-04`: an unreadable catalog keeps its warning during a search, and the hits of the other marketplace stay. |
| L1, L3 | Case F9 at 60 and 61 columns. Unit in `plugin-browser.test.ts`, titled `PBN-08`: 60, 61 and 62 columns with eight plugins. |
| P1, P3, P4 | Case P1. Unit in `pointer.test.ts` and in `plugin-browser.test.ts`, titled `TUI-S83`: each kind of target with the keys that do the same. |
| P2 | Case P2. Unit in `plugin-browser.test.ts`, titled `TUI-S81`: each kind of target with each way to take a press back. |
| P5 | Case P5. Unit in `pointer.test.ts`: a target with another part. |
| P6 | Case P6. Unit in `plugin-browser.test.ts` and `text-editor.test.ts`, titled `TUI-S96`. |
| P7 | Case P7. |
| P8 | Case P8. |
| P9, P10, P11, P12 | Case P9. Unit in `viewport.test.ts` (`offsetAt`) and in `plugin-browser.test.ts`, titled `TUI-S16` and `TUI-S18`. |
| P13 | Unit in `plugin-browser.test.ts`, titled `TUI-S88`. Cases P1 and P2 in Pi for the buttons and the motion. |
| P14 | Unit in `plugin-browser.test.ts`: "ignores the pointer in a terminal that is too small" and "the wheel moves nothing behind the message of a small terminal". |
| P15, P16, P17, P19 | Cases P15 and P15-mixed. Unit in `viewport.test.ts` (`pageMove`) for 0, 1, 14, 15 and 40 entries of one height, and for lists of mixed heights, titled `TUI-S18`. |
| P18 | Case P18. Unit in `plugin-browser.test.ts`, titled `TUI-S119`. |
| N8 | The scenario "Catalog text fits the terminal cell boundary" in catalog.feature at 79 and 80 columns. |
| L5 | Case L5. Every cell in the monochrome theme, which keeps inverse styling, needs a marker or an inverse cell on both sides. |
| L6 | Case L6. Unit in `plugin-browser.test.ts`: "keeps the text, the caret and the row through a frame that is too small", and in the tests titled `TUI-S81` a press that a small terminal takes back. |
| L7 | Unit in `plugin-browser.test.ts`, titled `TUI-S30`: the strip and the logo at 79, 80, 87 and 88 columns. |
| L2 | The frames of the 14 search cases at 60 by 20 without the blank row, and from 24 rows with it. |
| L4 | The hint steps of S9, S20, S20-long and N3, and the frames of the 15 cases at 60 to 120 columns. The hint that TUI-S87 drops on a narrow row was not proved here. Since 2026-12-25 `footer-hints.test.ts`, Q1-box and Q3-keep prove it ([04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md), row C7). |
| N13 | Case N13. The unit tests of `plugin-browser.ts` titled `PBN-04` use one plugin name in both scopes and in two marketplaces. |
| N19, bottom end | Case N19. Up on the first row belongs to S10. |
| PBC-07, pointer | Unit in `plugin-browser.test.ts`, titled `PBC-07`: a wheel step, an arrow cell and a thumb drag read as many descriptions at 100 as at 2,000 plugins. |
| PBC-07, keys | The unit tests of `plugin-browser.ts` titled `PBC-07` count the names and descriptions that Down, PgDn and End read at 100 and at 2,000 plugins. The tests of `browser-list.ts` and `viewport.ts` check that lists are reused and that a page key reads the heights of a few pages only. No page key leaves out an entry (TUI-S18). Two pages have entries in common only at an end of the list, or where a tall entry does not fit whole. |

## Reviewed differences

| Reviewed difference | Decision |
| --- | --- |
| N12: after a scope change that hides the focused plugin, the pin marks the first row and Pi the row in its place | The rule of CONTEXT for a row that goes. The route of the comparison ends before that key. |
| F19: after a filter that hid everything, the pin marks the first row and Pi the plugin that had the marker | Criterion 3 of ROADMAP.md asks for the earlier row. The route of the comparison ends before that part. |
| The pin lists the marketplaces of Filters in the order of their records, Pi by name | All lists of Pi are in the order of their names. The fixtures of F12, F15 and N20 have their marketplaces in that order, so no frame shows this difference. |
| Escape from a search of Filters keeps the marker on its row in Pi. The pin moves it to the first status unless a marketplace has it | TUI-S46. No case presses Escape there on a status or a bulk row. |
| P8, P9, P15 and P15-mixed: until Phase 4 the reference lost the unused checkbox columns of a row, also when the marker was on it. Since 2026-12-25 Pi has the columns, and no rule changes them | The rule "Unused selection gutter" of P8, for the same catalog. The pointer and the page keys put the marker on unavailable plugins, which P8 never did. |
| P7-notice: when a press clears a notice of two rows, the pin moves the rows of the page at once and loses the click. Pi keeps the rows of the notice free until the release, a key, a wheel step or a new size ends the press | TUI-S81: a press belongs to the target under it, so the press and the release must see the same rows. A notice of one row leaves the same frames on both sides, and the comparison clicks there. No case of the comparison clicks while a notice of two rows shows. |
| P15-mixed: the pin moves the marker and the view by the number of plugins on the shown page, so it leaves out plugins where the next page has room for fewer. Pi starts the next page after the last plugin shown, and ends the page before at the first one | TUI-S18: a page key moves by one visible page. Where all rows have one height, both sides show the same pages. The route of the comparison pages only where the pin leaves out nothing. |
| D9-disable: the pin keeps the lines of its record after Disable, because it reads no server. Pi gives a server no state while its plugin is disabled | PBC-04 and BLT-05. For both the scenario runner and the comparison, the fixture gives the pin the lines of the offer when a plugin becomes disabled. No row is masked. |
| D8: the pin says `{options not set} token. Partial installation leaves these options unset.` and Pi shows the note of `/claude:plugin info` | The browser and the typed command use one wording. The route of the comparison ends before Info. |
| D10 and R13-overflow: the pin has no line for dependencies | PBC-04. The comparison writes the line from the fixture onto the blank rows below the last line of the pin's Info. This rule has no end date. |
| D9-variables, D9-state and D9-disable: the pin names the MCP implementation, `MCP implementation: builtin`, and Pi names the companion, `Requires mcp` | PBC-04. Pi uses the word of the typed command. In Info the comparison replaces that one row. The scenario runner does the same, and drops the row from the install form, where Pi names only a missing companion. This rule has no end date. |

### Allowances that stay in the comparison

I read every rule of `scripts/tui-compare.mjs` and `scripts/tui-scenarios.mjs` on 2026-12-23 and compared it with the table in [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). No rule for a control of this area was left, so none was deleted. Each remaining rule was used in the full comparison below.

| Rules | End |
| --- | --- |
| Pending, Messages and Settings tabs, the count of the compact strip, message counts, `Reload now ^R`, `Fetch`, the prompt of a long result (D-PBT-05) | Phase 3 (Pending: Phase 7) |
| Selection checkbox and its columns, `Space select`, Partial, Map model and the rows that they take from the text of the install form, `Install` and the Partial note on the page of a partial or a remote plugin | Phase 4. All gone on 2026-12-25, see [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md) |
| `Actions ^A` on Installed, Update now, Reinstall, Update plugins, Reinstall plugins, Keep data, Prune | Phase 5. All gone on 2026-12-27, see [05-CASES.md](../05-installed-plugin-management/05-CASES.md) |
| `Bootstrap ^B`, `Add marketplace ^N`, marketplace `Actions ^A`, Update marketplace, Enable autoupdate, Remove marketplace, and the sentences that name them | Phase 6. Done on 2026-12-28 (06-01 through 06-06) |
| `? help` | Closed in Phase 8. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) |

Four rules have no end, because each is a decided difference and not a hidden control:

- D-PBT-06: the marker of the removal question in a terminal without inverse styling.
- D-PBT-07: installed names in alphabetical order on the page of a marketplace.
- PBC-04: the line `Dependencies:` in Info. The pin has no such line, and this area must show what a plugin needs.
- PBC-04: `Requires mcp` in Info, where the pin has `MCP implementation: builtin`.

### Where the two sides are not compared

- F17 is proved in Pi only, by case P7 and a unit test. The comparison ends that route before the click.
- On 2026-12-28 (06-08) P8, P9, P15 and P15-mixed began comparing Browse and then the marketplace catalog with 40 installable plugins, including at 60 and 61 columns. Both browsers give Bootstrap its own row there. Pi also pages through mixed heights in the middle of a longer list. See [06-CASES.md](../06-marketplace-management/06-CASES.md#longer-routes).
- TUI-S87 was not written here, because no hint of this phase was too wide. Phase 4 wrote it. `footer-hints.test.ts` has each width at which the search hint and then the movement hint go. Q4-none ("A search without matches still offers the checked plugins") has the key on a list without rows, and Q3-keep the hidden count. See [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md), rows C6 to C8.

## Source audit

This is the audit table of [02-08-PLAN.md](02-08-PLAN.md), checked row by row against the proofs above. It stands in for the decision coverage of the GSD tools, which cannot read the decisions of 02-CONTEXT.md. Rows that I had to correct say so.

| Source | ID | Required outcome | Status | Proof |
| --- | --- | --- | --- | --- |
| Goal | 1 | Tabs by key and mouse, Escape, independent views, focus | Covered | N3, N9, N13, F1, P7 |
| Goal | 2 | Scope order, field editing, a paste cannot submit | Covered | F1, T2, T6, T14, T16 |
| Goal | 3 | Search equals the command, filters, rows and Info | Covered | S1, F12, F19, D6 to D11 |
| Goal | 4 | Paging, mouse, range, bounded work | Covered | P8, P9, P15, P15-mixed, the tests titled `PBC-07` |
| Goal | 5 | 60 by 20 and above, monochrome, no hidden action | Covered | P2, K4, L5, L6, the full matrix |
| Requirement | PBN-03 | Tabs and Escape | Covered | N3, N9, N17, P7 |
| Requirement | PBN-04 | View state and focus | Covered. F17 in Pi only | N13, N14, S24, F17, F19 |
| Requirement | PBN-05 | Scope order and memory | Covered | F1, F21, N12, P5 |
| Requirement | PBN-06 | Paging, bounds, mouse | Covered | N19, P1 to P19 |
| Requirement | PBN-07 | Editing with Unicode | Covered | S11, T1 to T18, P6 |
| Requirement | PBN-08 | Fit, hints, monochrome, recovery | Covered. TUI-S87 followed in Phase 4 | S9, S20-long, F9, F20, L5, L6, K4, the full matrix, and for TUI-S87 `footer-hints.test.ts`, Q3-keep and Q4-none |
| Requirement | PBC-02 | Matching, order, no limit | Covered | S1, S11, P8 |
| Requirement | PBC-03 | Statuses and marketplace checklist | Covered | S3, F9 to F22 |
| Requirement | PBC-04 | Rows and Info with unknowns | Covered. "Facts of the typed command" accounts for every field of the info command | D1 to D12 |
| Requirement | PBC-07 | Work per key and per wheel step | Covered | The tests titled `PBC-07` at 100 and 2,000 plugins, and the timings below |
| Research | Module split, cache rule | Six new modules, one kept result for each list | Covered | `browser-list`, `browser-text`, `info-rows`, `pointer`, `text-editor` and `viewport`, each with its test pair |
| Research | Harness gaps, restaging | Keys, readers, pointer, expired rules | Covered | The self-test and both audits |
| Research | Security patterns | Six threat patterns | Covered. Corrected: T-02-10 has two tests in place of the one that swaps a plugin under an open press, because no refresh can happen there | T-02-03, T-02-04, T-02-06 to T-02-14, T-02-19. T-02-05 is an accepted risk |
| Research | Scale | Timings, and no test asserts a time | Covered | 02-01-SUMMARY.md and "Timings" below |
| Research | Documentation | Guide, README, CHANGELOG | Covered | `docs/interactive-tui-harness.md`, both READMEs, `CHANGELOG.md` |
| Context | Tabs and view state | TUI-S14, S23, S24, S46, S47, S53, S100, S105 | Corrected: partly covered | N rows, F1, F19. AD7-search and AD7-scope cover focus after an add for TUI-S46 (06-02, 2026-12-27). In TUI-S105 the parts about Help, messages and Changes belong to later areas. When a resize makes the whole source of a marketplace fit, `Info` goes and `Browse plugins` gets the marker: unit in `plugin-browser.test.ts`, titled `TUI-S100`. |
| Context | Search | TUI-S27, S34, S42, S101, S113, D-PBT-07 | Covered | S rows, F12, F15, and the unit tests with these IDs |
| Context | Search | TUI-S87 | Covered in Phase 4 | `footer-hints.test.ts`, Q3-keep and Q4-none. See the section above |
| Context | Scope and Filters | TUI-S09, S10, S25, S32, S40, S43, S118 | Covered. In TUI-S118 the parts about Reset and bulk actions belong to later areas | F rows |
| Context | Text editing | TUI-S86, S92 to S94, S96 to S98, S111 | Covered | T rows |
| Context | Pointer and scrolling | TUI-S16, S18, S81, S83, S88 | Covered | P rows |
| Context | Rows and Info | PBC-04 order and wording | Covered | D rows |
| Context | Structure, Scale, Evidence | Modules, counting tests, row step | Covered | The tests titled `PBC-07` and the scrollbar step of P8 |
| Context | Verify what exists | TUI-S05, S12, S17, S26, S28 to S30, S39, S41, S49, S79, S102, S110 | Covered. The part of TUI-S79 that counts hidden checked rows followed in Phase 4 with Q3-keep and Q4-none | N8, P8, D1, D2, D3, L7, the unit tests titled `TUI-S30` and `TUI-S39`, the full matrix |
| Context | D-PBT-01, D-PBT-02, D-PBT-04 to D-PBT-06 | The pin first, one area at a time, the result document, the marker | Covered | This file, and the rules that stay in the comparison |

The tabs Pending, Messages and Settings, the Source field, the install checkboxes with `i`, and Help are not part of this area. D-PBT-03 belongs to the area of Autoapply.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBN-04. The browser must never act on a plugin, or give it focus, only because its name equals the name of the item that had the focus | Case N13. The unit tests titled `PBN-04` |
| PBC-02. A search must never confirm text that the browser hides, such as a credential in a marketplace source | Case S3. The unit tests titled `TUI-S101` |
| PBC-02. A search must not use the network, write a file or change installation state | T14 and T15 compare the files of both scopes. F9 and D11 count the git requests. `browser-list.ts` has no input or output |
| PBN-08. A comparison rule must never take its expected cell from the output of Pi | The rules of `scripts/tui-compare.mjs`, which change the frame of the pin. The self-test |
| PBN-07. A cut or a search text must never reach the system clipboard, a file or a later browser | Case T12 for a later browser. `CutRing` in `text-editor.ts` has no output |
| PBN-07. A paste must never run an action | Cases T14 and T15. The unit test titled `TUI-S111` |
| PBC-03. An empty list must never hide that a filter, a scope or a search caused it | Cases S20, F19, F20 and F21. The unit tests titled `TUI-S27`, one for each sentence |
| PBN-05. A scope choice or a filter must never change a record, or run an action in another scope than the row names | Cases F1, F12 and N12. The unit tests titled `PBN-05`, which press the key in one burst with Ctrl+S |
| PBN-06. No action may be reachable by pointer only | The unit tests titled `TUI-S83`, one for each kind of target with the keys that do the same |
| PBN-06. A press, a canceled click or an event of another button must never change an installation, a configuration or a choice | Case P2 compares the files of both scopes. The unit tests titled `TUI-S81` and `TUI-S88` |
| PBC-04. An unknown or unsupported fact must never read as supported or compatible | Cases D6 and D11. The unit tests of `info-rows.ts` titled `PBC-04`. An unavailable plugin with readable files lists `Skills · supported` above its reasons, as the prototype does |
| PBC-04. Info must never show the value of a variable that a server reads | Cases D9-variables and D9-state. The typed row holds names only, and `info-rows.ts` reads no environment |
| PBC-04. A Runtime line must never say that the plugin cannot be installed | The three forms of the line in "Facts of the typed command". In case D9-variables the install form shows them above an Install that is offered |
| PBC-04. Info must never start a download to fill an unknown | Case D11: the git host receives no request. The unit test "Info and its page run the offline info command alone" |
| PBN-08. A terminal below the minimum size must never act on input for a hidden control | Cases K4 and L6. L6 sends text, Enter and a click on a hidden option, then compares the files of both scopes. The unit test "ignores the pointer in a terminal that is too small" |
| PBN-08. Focus must never be shown by color alone | Cases L5 and M3-plain, and every cell of the monochrome theme. Without inverse styling, the full tab strip does not show the open tab, on the pin and in Pi |

## Final evidence

All runs used revision `b37949377c83b33334a832ff78e0b65beac77a05` with Node v26.15.1 on Linux, on 2026-12-23 and 2026-12-24. Between the first run and the last one no file of the repository changed. The commit after it changes only the ledger and the planning files.

| Check | Result |
| --- | --- |
| `tui-reference.mjs --probe` | 3 of 3 |
| `tui-scenarios.mjs` | 140 of 140 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 31 of 31 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs --all` | 2,618 of 2,618 cells, 27,769 of 27,769 steps, none missing, none failed. 5,948 seconds. Report `/var/tmp/pbt/pi-tui-compare-OwtjrE` |
| Cucumber with faults | adapter 177 of 177 and builtin 3 of 3 fail with an assertion at their named step |
| Cucumber without faults | adapter 177 of 177 scenarios and 4,519 steps, builtin 3 of 3 and 60. Reports `/var/tmp/pbt/browser-cases.gLBDXM` |
| Ledger | 180 rows. 115 of them changed, and only in the line number of the assertion |

The comparison has 164 cases. Each runs at 60 by 20, 61 by 21, 79 by 24, 80 by 24 and 100 by 32 in dark, light and monochrome. 158 of them also run at 120 by 40 in dark. The five K4 cases and L6 do not, because they bring their own small terminal. I counted the cells from `matrix.json` and compared the number of steps with each `run.json`. 4,710 steps matched without any rule, and 23,059 matched after the rules above.

### Changes after these runs

The review found five faults, and their fixes came after the runs above. They added cases P7-notice and P15-mixed and more steps to R13-overflow and T6. The ledger now has 182 rows. [02-REVIEW-FIX.md](02-REVIEW-FIX.md) lists the checks of the fixes.

### Repeat after the review fixes

All checks in this table ran on revision `cf9772ee34b2c0abb40d82cd5bfad73fda875fec` on 2026-12-24. No file under test changed between them.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 142 of 142 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 33 of 33 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs --all` | 2,650 of 2,650 cells, 28,173 of 28,173 steps, none missing, none failed. Report `/var/tmp/pbt/pi-tui-compare-IyIrCj` |
| Cucumber with faults | adapter 179 of 179 and builtin 3 of 3 fail with an assertion at their named step |
| Cucumber without faults | adapter 179 of 179 scenarios and 4,584 steps, builtin 3 of 3 and 60. Reports `/var/tmp/pbt/browser-cases.j9Nx9P` |
| Ledger | 182 rows. A newly recorded ledger is identical to the committed one |
| `npm run check` | exit 0 |

The comparison now has 166 cases. Of these, 160 run at 120 by 40 too.

### Repeat after the server facts and long searches

The verification found that Info left out facts about MCP servers, and that a very long search pushed the hints off a small screen. Both are fixed, with cases D9-variables, D9-state and S20-long. All checks in this table ran on revision `84fd8a109d22bb4570eef7a44e7f672b1f9f599c` on 2026-12-24. No file under test changed between them.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 145 of 145 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 34 of 34 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs --all` | 2,698 of 2,698 cells, 28,643 of 28,643 steps, none missing, none failed. Report `/var/tmp/pbt/pi-tui-compare-QfvU6E` |
| Cucumber with faults | adapter 181 of 181 and builtin 5 of 5 fail with an assertion at their named step |
| Cucumber without faults | adapter 181 of 181 scenarios and 4,618 steps, builtin 5 of 5 and 97. Reports `/var/tmp/pbt/browser-cases.F2FWzK` |
| Ledger | 186 rows. A newly recorded ledger is identical to the committed one |
| `npm run check` | exit 0 |

The comparison now has 169 cases. Of these, 163 run at 120 by 40 too.

### Repeat after the review of the server facts

The review of the fixes above found that Info kept an old server state after an action from a list, and that it cut the server name wrong for a plugin with a colon in its name. Both are fixed, with case D9-disable. [02-REVIEW-FIX.md](02-REVIEW-FIX.md) has the details. All checks in this table ran on revision `1e685d354d43dd7277d0771e604b32c4c238b4a3` on 2026-12-24. No file under test changed between them.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 146 of 146 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 34 of 34 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs --all` | 2,714 of 2,714 cells, 28,869 of 28,869 steps, none missing, none failed. Report `/var/tmp/pbt/pi-tui-compare-4BcEgV` |
| Cucumber with faults | adapter 181 of 181 and builtin 6 of 6 fail with an assertion at their named step. The adapter run is the second one, see below |
| Cucumber without faults | adapter 181 of 181 scenarios and 4,618 steps, builtin 6 of 6 and 119. Reports `/var/tmp/pbt/browser-cases.Go4hjo` |
| Ledger | 187 rows. A newly recorded ledger is identical to the committed one |
| `npm run check` | exit 0 |

The comparison now has 170 cases. Of these, 164 run at 120 by 40 too.

In the first adapter run with faults, case I1 failed for the wrong reason: Pi in a terminal was not ready within 15 seconds. The audit refused that run. The cause was not found. I ran the whole stream again on the same revision, and all 181 scenarios failed at their named step. The first report is `/var/tmp/pbt/red-adapter-I1-timeout.ndjson`.

### One failed Cucumber run

The first clean run of the adapter profile failed in 1 of 177 scenarios. Its reports are in `/var/tmp/pbt/browser-cases.3Hvwnv`. In "Noninteractive browse rejects arguments before opening the browser", Pi in print mode did not end within 25 seconds.

The cause is in the Cucumber harness and not in the browser. The harness gives a Pi for one command a compile cache that is empty at the start of each run, while a Pi in a terminal uses one that stays. The order of the scenarios is random. When a print-mode or json-mode command is the first user of that cache in a worker, Pi compiles the whole extension within the 25 seconds of the step. I ran that scenario alone twice, with four workers each. All eight commands were the first in their worker, and each took 21.8 to 22.7 seconds. In a warm worker they take about 2 seconds. A busy machine passes the limit.

The runner for one command came with #332 and is on `main`. I did not change it, because the file is outside this work and a change would end the freeze. I ran all four streams again in a new folder on the same revision, and all passed. Until the harness is fixed, this failure can come back in any run, also in CI. It is recorded in [deferred-items.md](deferred-items.md).

### Timings

A script outside the repository called the browser and its list directly at 100 by 32, with one marketplace of available plugins. Each value is the median and the 95th percentile, in milliseconds. "Down" is one key and its frame, 60 times. "Search" is one filter and ranking of the whole set for a new query of three words, 40 times. The machine had other work at the time. No test checks a time.

| Plugins | Down, median | Down, p95 | Descriptions read for each Down | Search, median | Search, p95 | Matches |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 0.46 | 0.85 | 11 | 0.21 | 0.52 | 36 |
| 1,000 | 0.43 | 0.62 | 11 | 3.01 | 5.33 | 482 |
| 10,000 | 0.44 | 0.62 | 11 | 49.01 | 93.62 | 5,805 |

Moving in a list does not depend on its length. A letter typed in a search of 10,000 plugins takes about 50 milliseconds. An earlier run of the same script, a moment before, gave 0.40, 0.49 and 0.72 for Down and 0.17, 5.40 and 48.86 for the search.
