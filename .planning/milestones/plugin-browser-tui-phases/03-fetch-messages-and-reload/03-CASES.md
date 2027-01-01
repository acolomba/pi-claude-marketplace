# Phase 3 browser cases and evidence contract

This file records the cases of Reload now, Settings, Messages, Fetch and Retry. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The inventory is in [03-RESEARCH.md](03-RESEARCH.md), section "Inventory of prototype behavior".

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`. Its comparison case then has a route with the nearest screens that both sides have.

The letters of the inventory rows G, N, F, R and S are taken by older cases, so the cases of this phase have the letter that their plan gives them. Z stands for Reload now and Settings, G for Messages, W for the work of a running operation, X for Fetch and Y for Retry.

## Production feature files

| Feature | Cases |
| --- | --- |
| [reload-now.feature](../../../features/plugin/tui/reload-now.feature) | Z1-key, Z2-click, Z3-settings, Z4-busy, Z5-journey |
| [messages.feature](../../../features/plugin/tui/messages.feature) | G1-empty, G2-list, G3-scope, G4-page, G5-gone, G6-dismiss, G7-many, G8-reopen, G9-cancel, G10-clear, G11-error, G12-fade, G13-market |
| [operations.feature](../../../features/plugin/tui/operations.feature) | W1-move, W2-busy, W3-late, W4-closed, W5-toggle, W6-away, W7-unread, W8-gone, W9-reopen, W10-below |
| [fetch.feature](../../../features/plugin/tui/fetch.feature) | X1-fetch, X2-none, X3-scope, X4-keep, X5-fail, X13-mark, X14-info, X15-below |
| [fetch-many.feature](../../../features/plugin/tui/fetch-many.feature) | X6-market, X7-all, X8-none, X9-cancel, X10-again, X11-closed, X12-lock |
| [retry.feature](../../../features/plugin/tui/retry.feature) | Y1-fetch, Y2-install, Y3-gone, Y4-remove, Y5-canceled, Y6-market, Y7-secret, Y8-dependency, Y9-refused |
| [catalog-text.feature](../../../features/plugin/tui/catalog-text.feature) | C11-forged, added after the security audit |
| [install-results.feature](../../../features/plugin/tui/install-results.feature) | R8, R13-overflow and R14-long, changed in 03-03 |
| [plugin-info.feature](../../../features/plugin/tui/plugin-info.feature) | D11, changed in 03-05: the page of a remote plugin starts with `Fetch`, so its keys reach Info with End |

The scenario "An empty search field passes the tab keys to the tabs" in search.feature (N3) now ends the same way on the pin and in Pi, because both have Settings behind Browse.

## Rules of the comparison

`scripts/tui-compare.mjs` read `current_phase` from STATE.md. A rule ended when that number reached its due phase. This table records the Phase 3 rules.

| Rule | What it does to the frame of the pin | Due | Ends with |
| --- | --- | --- | --- |
| `hiddenTabs`: Pending | Takes the tab out of the full strip. In the compact strip it corrects the place and the total. | 7 | Phase 7 |
| `stageSettings` | Omitted the Settings rows and descriptions for Autoapply, Import, Reset and Help. | 7 and 8 | Phase 7 restored Autoapply. Phase 8 restored the other rows. |
| `omitOffer` | Omits `Install` on the page of a remote or partial plugin, with the note about Partial. It no longer omits `Fetch`. | 4 | Phase 4 |
| `hiddenRows`: `Prune unused dependencies` | Omits this row of `Plugin actions`. | 5 | Phase 5. Gone on 2026-12-27 (05-07) |
| `Actions ^A` on Installed | Omits the control, but only where the fixture of the case has no git plugin. Pi offers it when a plugin can be fetched, and the pin when a plugin is installed. The same control on Marketplaces stays hidden until Phase 6. | 5 | Phase 5. Gone on 2026-12-27 (05-06) |
| `stepToShown` | Sent Down on the pin to skip hidden rows, including those on Settings. It replaced the special End key for Info and the one for a page that started on `Install`. | 4 to 8 | Ended with the last hidden row in Phase 8 |
| `leaveFailure` | After a failure it gives the pin Escape until its form or question is gone, then puts the rows of the failure back. See "A failure on both sides". | none | Permanent. See "Reviewed differences" |
| `nameFetch` | On Messages, reads `/claude:plugin info --fetch` as `/claude:plugin fetch`, and joins the scope to the same row when it fits then. | none | Permanent. See "Reviewed differences" |

A selected tab always stays in the strip, so a pin that stands on a hidden tab fails the comparison. A rule that is due in Phase 4 and still there after the last plan of this phase fails the phase.

Gone since Phase 2: the rule that rewrote the strip as one text, the rule that read `Changes applied. Reload now ^R` as the old sentence, and the rule for `Settings`. With 03-02 the rule that hid the tab Messages and its count is gone too, so every frame compares the count. 03-03 ended the rule for `Clear messages ^L` and D-PBT-05, the automatic page of a long result. No rule for Messages is left.

D-PBT-06, the marker of a question without inverse styling, now reads the words of both buttons and covers Clear messages too. The spare row for the later `Reinstall`, due in Phase 5, applies to R13-overflow and R14-long as well, because they now end on the same page as R11 and R14-short. It also applies to Z5-journey, whose page has `Fetch` as its fourth action where the other pages have `Install in User scope`. This rule ended with 05-05: Pi has `Reinstall`, so no page needs a spare row.

In Phase 3 the pin needed extra keys to skip hidden tabs and reach `Reload now` on Settings. The comparison saved each extra step as `N-shown-1` and so on, with its frame, input and check for a new frame. A pointer event on a hidden tab stopped the comparison. Both sides now receive the same navigation keys.

## Reload now and Settings

Project `tools` offers `app`.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| Z1-key | Reload now activates the plugin that the browser installed | The running Pi has no skill `app-skill`. `Enter Enter Enter` installs `app`: `✓ Installed app.` and `Changes applied. Reload now ^R`. Pi only: Ctrl+R closes the browser, Pi prints its reload line, and the same Pi has the skill. |
| Z2-click | A click on the reload notice reloads Pi | `app` is installed in Project, and the running Pi has its skill. `Right Space` disables it. The notice stands three spaces after the range. Pi only: a click on it reloads Pi, and the skill is gone. |
| Z3-settings | Settings offers Reload now when nothing has changed | After Pi started, another Pi installs `app`. In Phase 3, `Left` wrapped to Settings with `❯ Reload now`, its description, no field, no range, no notice. Ctrl+R and typed text change nothing. `Right` goes to Browse, `Shift+Tab` back. Since Phase 8, `Left` selects Autoapply and three Down presses reach `Reload now`. Only Pi reloads on Enter, and the skill of the other Pi's plugin is there. |
| Z4-busy | A refused reload keeps the notice and says what to do | Pi only. A scripted prompt runs a tool that waits for a file. The browser installs `app`. Ctrl+R closes it and Pi says `The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.` Opened again, the browser still has the notice. The tool ends, Ctrl+R reloads, and the notice is gone. |
| Z5-journey | A remote plugin works after Fetch, Install and Reload now | Project `gits` offers the remote plugin `ghp`, and the running Pi has no skill of it. `Enter Enter`: `✓ Fetched ghp.` without a reload notice, after the three requests of one fetch. `Up Enter Enter`: `✓ Installed ghp.` with the notice. The install asks the git host once whether the repository changed (D-SG-10) and downloads nothing. Back on Browse, `Left Left` shows Messages with `✓ Installed ghp.` above `✓ Fetched ghp.` Pi only: Ctrl+R reloads, the same Pi process has the skill, and a new browser has no message and no notice. |

On the pin, Reload now only closes the browser. So the routes of the comparison stop before it. The route of Z4-busy disables an installed plugin on its page and compares the notice there.

The Phase 3 route of Z3-settings crossed both ends of the tab strip and skipped Pending between Marketplaces and Messages. Phase 7 made Pending visible.

### Fault runs

Each fault changes what the result step reads, after the real keys. Production stays as it is.

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| Z1-key | 8 | lost notice | no row below `✓ Installed app.` |
| Z2-click | 9 | lost notice | `1–1 of 1` without the notice |
| Z3-settings | 10 | lost row | no `❯ Reload now` |
| Z4-busy | 12 | lost notice | `1–1 of 1` without the notice |
| Z5-journey | 15 | lost result | Messages without `✓ Fetched ghp.` |

## Messages

Project marketplace `tools` offers `app`, `lib` and `lint`. User marketplace `extras` offers `fmt`. All scenarios are in messages.feature.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| G1-empty | Messages says that there are none yet | `Right Right Right`: `No messages. Operation results appear here.` The strip says `Messages` without a number. No Scope row, no range, an empty first hint row. |
| G2-list | Messages lists results with their scope and command | `app` is installed in Project with Base and Local, `fmt` in User. Uninstalling Base of `app` leaves it installed, and Space disables `fmt`. The strip says `Messages (2)`. The newest result is first. Each has its mark, scope and command. |
| G3-scope | The scope of Messages narrows the list and not the count | With one message of User, Project shows `No messages in Project scope. Operation results appear here.` and the strip says `Messages (1)`. After the result of `app` the same view has only that one, and the strip says `Messages (2)`. |
| G4-page | A message opens the plugin it is about | Enter on the second message: title `Message`, text, `Scope: [project]`, command, `Open plugin`, `Dismiss message`. Enter opens the page of `app`. Escape returns to the message with the same action marked, then to the list with the same message marked. |
| G5-gone | Open plugin is gone when the catalog lost the plugin | Installing `app` leaves a message that offers `Open plugin`. Pi only: the marketplace stops offering `app`, and the browser uninstalls it. Then both messages offer only `Dismiss message`. |
| G6-dismiss | Dismissing a message removes that one alone | Three results. Dismissing the second leaves two, and the marker is on the third. Dismissing that last row leaves one with the marker. The strip counts along. |
| G7-many | Messages keeps every result and counts more than a hundred as 100+ | Space on `lib` in Installed 101 times, each after the result of the one before. The strip says `Messages (100)`, then `Messages (100+)`. `End` marks the first result, and the range is `87–101 of 101`. |
| G8-reopen | Messages survive closing the browser and end with a reload | Installing `app` leaves a message. Pi only: after closing the browser, a typed command and opening it again, the message is there. After a reload of Pi there is none, and no reload notice. |
| G9-cancel | Clearing the messages asks first and starts on Cancel | Two results. Ctrl+L asks `Clear all messages?`, says `Delete all 2 messages of the history.`, and has Cancel selected. Enter returns to the same marked message, and nothing is gone. Asked again, Right selects Clear and Escape returns with both messages. |
| G10-clear | Clear empties the history and leaves the plugins alone | Installing `app` leaves a message. Ctrl+L, Right and Enter: the strip says `Messages`, the list has its empty text, the control is gone, and there is no result. `app` stays installed. |
| G11-error | An error stays until its page changes, a success until the next key | Uninstalling Base of `app` gives `⊘ app stays installed: uninstall it from Local too.` on its page. Down keeps it, Escape removes it. Space on `fmt` gives `✓ Disabled fmt.`, and Down removes it. |
| G12-fade | The result of a finished action disappears after ten seconds | Pi only. Space on `lib` gives `✓ Disabled lib.` Without input it is gone within 15 seconds. The rows, the marker and `Messages (1)` stay. |
| G13-market | A change that a message led to stays on the page of the plugin | Pi only. A fetch of `gits` leaves a message. Its `Open marketplace` leads to `Browse plugins` and to `app`. Installing it stays on that page with the marker on Info. A failed Disable stays there too, with the marker on `Disable plugin`. Escape goes back to the list of `gits`, to its page and to the message. |

Three older cases changed with them. All use the plugin `app` with two agents of one name, or a marketplace that Pi cannot read after the write.

| ID | What it now shows |
| --- | --- |
| R13-overflow | At 60 by 20 the result has two rows, `✓ See Messages. Installed app. …`, and the page of `app` stays. Messages then shows the last warning at the end of the text. |
| R14-long | The same after Down during the refresh, in a wide and in a narrow terminal. |
| R8 | Pi only. The refresh after the install fails. The result ends with `Could not refresh the browser. Close it and try again.` The page and the list stay, and Messages has both sentences in one message. |

The route of G7-many opens the list and goes to its end. No step of a route waits without input, so the route of G12-fade ends the result with Down. The route of R8 stops before the failed refresh.

### Fault runs of Messages

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| G1-empty | 8 | lost row | no sentence |
| G2-list | 15 | wrong total | `Messages (9)` instead of `Messages (2)` |
| G3-scope | 21 | wrong scope | `[user]` behind the result of `app` |
| G4-page | 16 | lost row | no title `Message` |
| G5-gone | 15 | lost row | no title `Message` |
| G6-dismiss | 13 | lost sibling | the message of `lint` is gone too |
| G7-many | 10 | wrong total | `Messages (9)` instead of `Messages (100+)` |
| G8-reopen | 11 | lost result | no count in the strip after the browser opened again |
| G9-cancel | 14 | lost focus | no `❯` on the message after Cancel |
| G10-clear | 9 | wrong total | `Messages (9)` instead of `Messages` |
| G11-error | 18 | lingering result | the error still stands on the list |
| G12-fade | 8 | lost result | no `✓ Disabled lib.` before the wait |
| G13-market | 10 | lost focus | no `❯` on `Info` after the installation |
| R8 | 11 | lost result | no result on the page after the failed refresh |
| R13-overflow | 34 | lost final warning | the message without its last warning |
| R14-long | 52 | lost final warning | the message without its last warning |

### A crafted name in a result

C11-forged, "A plugin name cannot forge a row below a failed installation", is in catalog-text.feature. The plugin is `❯Install-again-to-repair-all-of-tools`, and the terminal has 60 columns. Its installation fails with `lock held`. The name does not fit behind `⊘ Install failed for`, so it starts the second row, and that row is `│ ❯Install-again-to-repair-all-of-tools: lock held.` The list of Messages quotes it in the same way. The fault `unquoted name` at step 8 takes the quote away.

## Operations

These cases own no inventory row. The pin ends each operation at once, so nothing on it shows what happens during one. All scenarios are in operations.feature and run in Pi only. Their comparison routes send the same keys, and each operation has ended before the next key.

Project marketplace `tools` offers `app` and `lib`. W3-late also has `cli`. In W5 to W7 `app` and `lib` are installed in Project. The installation of `app` is held while it owns the lock of the project scope. For a toggle the read of the catalog is held.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| W1-move | Users can move, search and read Info while an installation runs | Row: `Installing app…`. Escape goes back twice to the list, `/`, `li` and Enter search it, Enter opens `lib`, its Info opens and closes, Escape and Right show Installed. The row stays the whole time. Then the installation ends: `✓ Installed app.` |
| W2-busy | A second action during an installation only says what still runs | `kit` of a user marketplace was disabled first, so the reload notice is due. Then Enter on the form of `app`, Enter on `Install` of `lib`, Ctrl+R, Space on `kit`, a click on the notice, and `Reload now` in Settings each say `Still installing app. Wait for it to finish.` The key after each brings `Installing app…` back. At the end the record of Project holds `app` alone, and the project lock was taken once. |
| W3-late | A result never takes the page of a user who went elsewhere | During the installation the user searches Browse for `li`, and the caret stands between the two letters. After the result the same tab, search text, caret and rows are there, with `✓ Installed app.`, and the strip says `Messages (1)`. |
| W4-closed | A result after closing waits for the next browser | Ctrl+C during the installation. Pi has its editor back, and no browser row appears later. The installation ends. The next browser has the reload notice and one message, `Installed app.` |
| W5-toggle | Space changes a plugin without leaving the list | The marker is on `lib`. Space, with the read held: both rows stay, `❯ ● lib (installed)`, and the row says `Disabling lib…`. Then `✓ Disabled lib.` and `❯ ◍ lib (disabled)`. The record of `app` is as before. |
| W6-away | A toggle lets the user go elsewhere | Space on `app` with the read held, then Down and Right. On Marketplaces the row says `Disabling app…`, then `✓ Disabled app.`, and page and marker stay. Left shows `◍ app (disabled)`. |
| W7-unread | A plugin that cannot be read keeps its row and its state | The catalog of `tools` is no longer valid JSON. Space on `lib`: both rows and the marker stay, with `⊘ Disable failed for lib [project]. Cannot inspect this plugin.` Record and configuration are unchanged. Messages has one message, and its page shows the text of the read below the error. |
| W8-gone | Install works on a page whose marketplace left the scope meanwhile | `extras` is in both scopes, and `fmt` is installed in User. While Disable of `app` is held, the user opens `fmt` in Project, and `marketplace remove` takes `extras` out of Project. After the result the page of `fmt` is still there. Enter opens the form from the marketplace of User, and Enter installs `fmt` in Project. |
| W9-reopen | A browser that opens during an installation says what still runs | A tool keeps the scripted model busy, so Pi takes a second command. Ctrl+C closes the first browser during the installation. The next one says `Installing app…`. `Install` of `lib` and `Reload now` each say `Still installing app. Wait for it to finish.` Then `✓ Installed app.` shows there, Installed has no `app` to offer any more, and the strip says `Messages (1)`. |
| W10-below | A browser below another one knows what the other one started | Two browse commands during a turn of the model. The first one waits for its first read. In the browser of the second one `Install` of `app` fails with `lock held`. Then the other browser opens above it, starts the installation of `lib` and closes. In the lower one Escape goes from the page of `app` to the list, and the row still says `Installing lib…`. `Install` of `app` says `Still installing lib. Wait for it to finish.` At the end this browser shows `✓ Installed lib.`, and the strip says `Messages (2)`. |

The route of W9-reopen ends when the first browser closes, because the pin forgets its messages then. The route of W3-late has `lint` in the place of `cli`, because the comparison knows the names `app`, `lib` and `lint` in a list with boxes for a selection. The route of W7-unread disables `lib` and opens its message, because the catalog of the pin cannot break.

### Fault runs of the operations

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| W1-move | 21 | lost progress | an empty row above the hints on Installed |
| W2-busy | 18 | lost progress | an empty row above the hints on the page of `lib` |
| W3-late | 15 | submitted paste | the marker on the first plugin and no caret in the field |
| W4-closed | 15 | lost result | no count in the strip after the browser opened again |
| W5-toggle | 9 | lost progress | the two rows without `Disabling lib…` |
| W6-away | 13 | lost focus | no `❯` on `tools` after the result |
| W7-unread | 11 | lost result | the two rows without the error |
| W8-gone | 22 | lost focus | no `❯` on `Install` after the marketplace is gone |
| W9-reopen | 19 | lost result | no `✓ Installed app.` in the second browser |
| W10-below | 18 | lost progress | an empty row above the hints after Escape |

## Fetch

All scenarios are in fetch.feature. Project marketplace `gits` offers plugins from git repositories. A git source without a pinned commit can be fetched again at any time. A plugin from a folder, or one with a pinned commit that is already here, has nothing to fetch.

In Cucumber a loopback git host serves the repositories and logs every request. In the comparison the repositories are bare ones on disk with a `file://` address, because the comparison has no host. No run uses the network.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| X1-fetch | Fetching a plugin shows what it contains | `ghp` is remote. Opening Browse and its page sends no request. `❯ Fetch` stands before `Info`. Enter: `✓ Fetched ghp.`, available, version 1.0.0, `Components: Skills`, and `Install` above `❯ Fetch`. The host got the requests of one clone. Info then shows the skills and sends none. The list says available, and the message has `/claude:plugin fetch ghp@gits --scope project`. No reload notice in any of these rows. |
| X2-none | A plugin with nothing to fetch offers no Fetch | The page of `lib`, a folder plugin, has only `Install` and `Info`. The page of `pin`, with a pinned commit, has `Fetch` while it is remote. After Enter it has `Install` and `❯ Info`. |
| X3-scope | Fetching for one of two scopes names the scope | `gits` is in both scopes, and User has `ghp` installed. Browse in Project shows `◌ ghp (remote)`. Enter on Fetch opens `Fetch · ghp` with Scope on Project. End, Enter: `✓ Fetched ghp in Project scope.` The configuration and the record of User are byte for byte the same. |
| X4-keep | A fetch keeps the search and the filters | `lint` and `lint-more` are remote. The filters show only `Remote` and the marketplace `gits`, and the search is `lin`. After fetching `lint`, Escape shows `❯ ◌ lint-more (remote)` alone, with the same search. With `Available` on again, both plugins show. |
| X5-fail | A failed fetch keeps the version that was there | Pi only. `ghp` was fetched before, then the host answers 404. Enter on Fetch: `⊘ Fetch failed for ghp: source missing.` The page still has version 1.0.0, `Install` and `Info`, and Info shows the same contents. The page of the message has the causes and the output of git below. The configuration and the record of Project, with `app` installed, are byte for byte the same. |
| X13-mark | A marker that the user moved stays there when the fetch ends | Pi only. The host holds its answer for `ghp`. Enter on Fetch, Down to Info, then Ctrl+X: the marker stays on Info. The same with Retry in Messages: Down to the older message, then Ctrl+X, and the marker stays on that message. |
| X14-info | Info that opened during a fetch shows what the fetch got | Pi only. The read of the catalog is held, so the fetch of `ghp` cannot end. The user opens Info: `Compatibility unknown until the source is fetched.` The read ends, and Info stays open with `Skills · supported`. Escape: the page has `Components: Skills`, and the marker is on Info. |
| X15-below | Closing a browser leaves the fetch of the one below it running | Pi only. Two browse commands during a turn of the model. The lower browser fetches `ghp`, and the host holds its answer. The upper one opens with `Fetching ghp…   Cancel ^X`. Ctrl+C closes it. The lower one still has that row, and the host still holds the request. Ctrl+X there ends the request: `⊘ Fetch canceled for ghp.` |

X5 has no part on the pin. The pin ends a failed fetch with a fixed text and with `Retry`, which comes in 03-07. Its route opens the page of an installed plugin and fetches there with success, so the frames cover `Fetch` below the actions of an installed plugin. That plugin has no components. With components the pin leaves out a blank row at 60 by 20 to make room for `Update now` and `Reinstall`, which Pi does not have yet. No rule should hide that.

The route of X3 does not open Marketplaces, because the pin counts one plugin for each scope there.

### Fault runs of Fetch

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| X1-fetch | 11 | lost result | no `✓ Fetched ghp.` |
| X2-none | 9 | forged action | `Fetch` on the page of the folder plugin |
| X3-scope | 16 | wrong scope | `✓ Fetched ghp in User scope.` |
| X4-keep | 19 | ignored query | `app` of the marketplace that the filters hide |
| X5-fail | 12 | lost action | no `Install` after the failure |
| X13-mark | 14 | lost focus | no `❯` on `Info` after the cancellation |
| X14-info | 13 | stale contents | `Compatibility unknown until the source is fetched.` after the fetch |
| X15-below | 17 | lost cancel | no `Cancel ^X` in the lower browser after the upper one closed |

`forged action` now also adds a row `Fetch` before `Info`. Before, it could only change a quoted catalog text.

## Fetch many plugins

All scenarios are in fetch-many.feature. A fetch of a marketplace, of a scope or of both scopes downloads one plugin after another. The loopback git host holds its answer for one plugin where a scenario needs a fetch that still runs. No scenario waits for a fixed time: each step waits for a row of the browser or for a request in the log of the host.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| X6-market | Fetching the plugins of a marketplace says how many | Project `gits` offers the remote plugins `one` and `two`, and `app` from its folder. Its page has `Browse plugins (3)` and `Fetch plugins`, and opening it sends no request. Enter on `Fetch plugins`: `✓ Fetched 2 plugins of gits.` The page stays with the marker on the action, and the host got the requests of two clones. The message has `/claude:plugin fetch @gits --scope project`, and `Open marketplace` opens the page of `gits`. |
| X7-all | A fetch of every plugin takes a scope | Project `gits` offers `one` and `two`, User `more` offers `three`, and `app` is installed. Installed has `Actions ^A`. Ctrl+A: `‹ Plugin actions` with `❯ Fetch plugins`. Enter: `‹ Fetch plugins` with `Scope`, `❯ All`, `Project` and `User`, and still no request. Enter: `✓ Fetched 3 plugins.` on `Plugin actions`. The message has `Scope: [project] [user]` and `/claude:plugin fetch`. |
| X8-none | A scope with nothing to fetch cannot be chosen | User has only `tools`, a folder marketplace. `No sources need fetching in this scope` stands under `User`. Down from `Project` changes nothing. Enter on `Project`: `✓ Fetched 1 plugin.` The message has `/claude:plugin fetch --scope project`. |
| X9-cancel | Canceling a fetch says what was fetched and what was not | Pi only. `one`, `two` and `three` are remote, and the host holds its answer for `two`. The row above the hints says `Fetching two@gits: 1 of 3 done   Cancel ^X`. Ctrl+X: `Canceling…`, then `⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started.` The host saw the request for `two` end early and none for `three`. `one` is available, the others are remote. The message names each group. The configuration and the record are byte for byte the same. |
| X10-again | A canceled fetch can start again at once | Pi only. After the same Cancel the host answers again. Enter on the same action: `✓ Fetched 3 plugins of gits.` Project then has three clones and no unfinished one. Each plugin took the lock of the scope for itself, so the canceled one had given it back. |
| X11-closed | Closing the browser cancels the fetch that runs | Pi only. Ctrl+C while the host holds `two`. Pi has its editor back at once, the host sees the request end, and no row of the browser appears. The next browser has `Messages (1)`, the message of X9 and no reload notice. |
| X12-lock | A held scope fails only its own plugins | Pi only. Another process holds the lock of Project. All: `⊘ Fetched 1 of 2 plugins.` The message says `one@gits: lock held.` The plugin of User is available. The configuration and the record of both scopes are byte for byte the same. |

X9 to X12 have no part on the pin. The pin finishes a fetch in the same step that starts it, so nothing can stop it, close it or run beside it. It also has no lock and no other process. Their routes compare the nearest screens that both sides have: `Project` on the scope page (X9), the same fetch twice (X10), Ctrl+C after a result (X11), and `User` on the scope page (X12).

The routes of X6, X10 and X11 click `Fetch plugins` instead of pressing Down. In a narrow terminal a long source adds the row `Info` to the page of a marketplace, so the number of Down keys depends on the width.

The first version of the scope page drew the sentence under a scope in the muted color. The frames of X8 showed that the pin draws it in the normal one, and Pi now does the same.

**With no installed plugin a fetch of every plugin cannot be reached.** `Actions ^A` is absent on an empty Installed, as on the pin. The page of each marketplace still has `Fetch plugins`.

### Results of a fetch of several plugins

| What happened | Text |
| --- | --- |
| Every plugin was fetched | `✓ Fetched 2 plugins of gits.`, or `✓ Fetched 3 plugins.` without a marketplace |
| Some failed | `⊘ Fetched 1 of 2 plugins.`, and a line for each failure in the message, such as `one@gits: lock held.` |
| All failed | `⊘ Fetch failed for gits: ` with each reason once |
| A catalog cannot be read | It has no number. `⊘ Fetched 1 plugin. Cannot read tools [project].` When nothing else was to fetch: `⊘ Fetch failed for tools: unparseable.` |
| Stopped | `⊘ Fetch canceled: ` with the numbers of fetched, failed, canceled and not started plugins. An empty group is left out |
| Stopped after the last plugin ended | The result of a complete fetch. Nothing was canceled, so nothing says so |
| Stopped, one plugin | `⊘ Fetch canceled for ghp.` |

A source that fails after the stop is canceled, whatever its error says, because a git that is stopped can fail in several ways. `lock held` is the exception: no git ran for it. A failure before the stop keeps its reason.

### Fault runs of Fetch many plugins

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| X6-market | 12 | wrong count | `✓ Fetched 1 plugins of gits.` |
| X7-all | 21 | wrong count | `✓ Fetched 2 plugins.` |
| X8-none | 12 | lost focus | no marker on `Project` |
| X9-cancel | 12 | lost cancel | the row of the fetch without `Cancel ^X` |
| X10-again | 16 | lost result | no result of the second fetch |
| X11-closed | 20 | lost result | no `Messages (1)` in the next browser |
| X12-lock | 20 | wrong reason | another reason than `lock held` |

`lost cancel` and `wrong reason` are new. `wrong count` now also changes the number in `Fetched N plugins`.

X10 and X11 passed on their first run, because the stop of X9 already had the code that they need. Two temporary changes showed that they can fail: one abort signal for every fetch turned X10 red with `Fetch canceled: 3 not started.`, and closing without the stop turned X11 red because the request stayed open.

## Retry

All scenarios are in retry.feature. A failure comes from a state lock that another process holds, or from the git host. No scenario waits for a fixed time.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| Y1-fetch | Retry fetches the plugin that could not be fetched | The host answers 404 for `ghp`: `⊘ Fetch failed for ghp: source missing. See Messages.` The message has the causes, the scope, the command, and `❯ Open plugin`, `Retry`, `Dismiss message`. The host answers again. Down and Enter: the list of Messages with `✓ Fetched ghp.` first and marked. Pi only: a remote plugin that is not pinned can be fetched again, so the first message still offers Retry. |
| Y2-install | Retry installs in the scope and configuration of the first attempt | An install of `app` in User and Local fails with `lock held`. After the release Retry installs it without a form. Both messages show `/claude:plugin install app@tools --scope user --local`. The first message has no `Retry` any more. Pi also checks that only the Local file of User declares `app`. |
| Y3-gone | A failure that was settled offers no Retry | Disabling `app` fails. After the release Space disables it on Installed. The old message has only `Open plugin` and `Dismiss message`. Pi only: enabling fails, its message is open, and the other Pi enables `app` with the typed command. Enter on `Retry`: `✓ Nothing left to retry.` and no new message. |
| Y4-remove | Retry of a removal asks again | Uninstalling `app` fails, and the marker stays on `Uninstall`. Retry shows `Uninstall app?` with its preview and `Cancel` selected. Enter keeps the plugin and returns to the message in its list. Retry again, Right, Enter: `✓ Uninstalled app.` |
| Y5-canceled | Retry after a cancellation fetches only the rest | The state after X9-cancel. Retry: `✓ Fetched 2 plugins of gits.` The log of the host has no second request for `one`. |
| Y6-market | Retry repeats the fetch of a marketplace | Both plugins of `gits` fail: `⊘ Fetch failed for gits: source missing. See Messages.` Retry: `✓ Fetched 2 plugins of gits.` Both messages offer `Open marketplace`, and only the first one offered `Retry`. |
| Y7-secret | A failed fetch shows no credential of its source | The address of `ghp` has a user, a password and a token, and the host refuses. The notice, Info and the message have none of them. |
| Y8-dependency | Retry changes a dependency that no configuration declares | `lib` stays installed after its last dependent `app` is gone. Disabling and uninstalling it fail with `lock held`, and each result ends with `See Messages.` After the release Retry of the removal asks again and uninstalls `lib`. |
| Y9-refused | Retry repeats a fetch that failed before it named a plugin | An earlier release wrote the record of Project, so the fetch of `gits` is refused. Its message offers `Retry`. After `/claude:plugin reset --scope project` Retry fetches both plugins of `gits`. |

### The rule

`retrySelection` in `browser/retry.ts` decides from the stored intent and the lists that were read last. It reads no text. The page of a message and the action `Retry` ask it, each after a new read. A message that succeeded, whose declaration was removed while the plugin stays, or whose names no command accepts, never offers Retry.

| Operation | Retry is offered while |
| --- | --- |
| Fetch of one plugin | its entry in that scope still has a source to fetch |
| Fetch of many | at least one source that is not done is still offered and has a source to fetch. Only those run |
| Fetch of many that failed before it named a source | its marketplace and scope still have a source to fetch, or a catalog there cannot be read. The whole selection runs again |
| Install | the scope can install the plugin with that configuration, and the configuration does not declare it |
| Enable | the record is there, the configuration declares it, and the plugin is disabled |
| Disable | the record is there, the configuration or nothing declares it, and the plugin is enabled |
| Uninstall | the record is there, and the configuration or nothing declares it |

Nothing declares a plugin that was installed only as a dependency. Retry of its change uses Base, as its page does. With `--local` there is no Retry.

`Retry` then goes back to the list of messages and starts in the scope and configuration of the first attempt. An install reads its offer first. When it is not the offer that the user confirmed, the form opens with the first choices and `The offer changed. Check it again.` A removal only opens its question, with a new preview and `Cancel` selected. When nothing is left: `Nothing left to retry.`, without a message. While the catalog of a target cannot be read, the message keeps its `Retry`, but choosing it starts nothing and says `Cannot read tools [project].` A fetch in which only a catalog failed offers no Retry.

An error row ends with ` See Messages.` only when its message offers Retry and the words fit in the row.

### A failure on both sides

The pin can let one operation fail (`failNext`), and it always gives the reason `source unreachable`.

- The fixture has `failure`, with the operation, the reason and the causes. The launcher of the pin puts this reason and these causes into the message. They never come from the screen of Pi. The self-test "a wrong reason of a failure changes the comparison" turns the comparison red.
- Pi fails for real. The runner moves the repository away or holds the state lock until the result is there.
- After a failure the pin stays on its form or its question. Pi goes back to the page of the plugin or marketplace. The pin gets one Escape for each page, saved as `N-left-1` and so on. The Escape removes the error too, so its rows of the frame before are put back at the same place. The rule stops when they would cover a row. A failed change from a list, as in Y3, has no form, so nothing of this happens. `run.json` names both changes under `left`.

Y5 and Y7 have no part on the pin in the stand-in replay, because the pin fetches at once, so nothing can be stopped there, and its plugins have no address with a credential. Their routes compare the nearest pages that both sides have: a complete fetch of `gits` with its message, and the page and Info of a remote plugin. Y3 stops on the pin before the second failure, because it can fail only once and has no other Pi. The routes of Y8 and Y9 stop before their second step for the same reasons: Y8 has one failure and one message, and the fetch of Y9 works at once. The pin also cannot start with a dependency alone, so its `lib` in Y8 is declared.

### Fault runs of Retry

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| Y1-fetch | 10 | lost retry | the page of the message without `Retry` |
| Y2-install | 14 | wrong scope | `✓ Installed app.  [project]` |
| Y3-gone | 21 | stale acceptance | `✓ Installed app.` instead of `✓ Nothing left to retry.` |
| Y4-remove | 14 | lost focus | no marker on the message after `Cancel` |
| Y5-canceled | 16 | wrong count | `✓ Fetched 1 plugins of gits.` |
| Y6-market | 12 | lost retry | the page of the message without `Retry` |
| Y7-secret | 14 | leaked source | a part of the address in the output of the terminal |
| Y8-dependency | 11 | lost retry | the page of the message without `Retry` |
| Y9-refused | 11 | lost retry | the page of the message without `Retry` |

`lost retry` is new.

## Inventory rows

"Unit" means a test in `test/edge/`. A case proves its row with its scenario, its fault run and its frames. A row without a proof names the plan or the phase that owes it.

| ID | Behavior | Proved by, or owed by |
| --- | --- | --- |
| G1 | Tabs in the order of the pin | Settings: case Z3-settings. Unit in `browser/tab-strip.test.ts`, titled `TUI-S5`. Messages: cases G1-empty and G2-list. Pending: Phase 7. |
| G2 | `Messages (N)` in the strip | Cases G2-list, G3-scope and G7-many. Unit in `browser/tab-strip.test.ts`, titled `TUI-S15`, for 1, 100 and 101. |
| G3 | A message never moves the layout | Unit in `browser/plugin-browser.test.ts`, titled `TUI-S30`: only the width of the terminal decides the form of the strip, at 79, 80, 87 and 88 columns. The same test checks these widths with `Messages (100+)`, and 60 columns. |
| G4 | The count beside the compact strip | The frames of G2-list, G3-scope and G7-many at 60 by 20. The row "number of messages in the compact strip" of the `TUI-S83` table for its click. |
| G5 | Scope row of Messages | Cases G1-empty, G2-list and G3-scope. |
| G6 | A row of Messages | Cases G2-list and G3-scope. Unit in `browser/message-rows.test.ts` for a message of two scopes and a long text. |
| G7 | The command in the second line | Case G2-list for one command. Unit in `browser/message-rows.test.ts` for several. Phase 4 for the batches that make them. |
| G8 | Newest first | Cases G2-list and G7-many. |
| G9 | `Clear messages ^L` | Cases G9-cancel and G10-clear. G3-scope shows it while the scope has no message, G1-empty and G10-clear show that it goes with the last message. Unit in `browser/plugin-browser.test.ts`: its row of the `TUI-S83` table for the click. |
| G10 | The question before Clear | Cases G9-cancel and G10-clear. Unit in `browser/plugin-browser.test.ts`: the arrows, Tab, both buttons, one message, and that Clear adds neither a message nor a result. |
| G11 | The page of a message | Cases G4-page, G5-gone and G6-dismiss for the text, `Open plugin` and `Dismiss message`. Unit in `browser/plugin-browser.test.ts`, under "the page of a message" and "Open plugin", for several lines and for scrolling. Case X6-market for `Open marketplace`, cases Y1-fetch and Y3-gone for `Retry`. |
| G12 | The empty text | Cases G1-empty and G3-scope. |
| G13 | `Open marketplace` | Case X6-market. Unit in `browser/plugin-browser.test.ts`: its row of the `TUI-S83` table, and "a message offers no marketplace that is gone". |
| G14 | The fixture of 105 messages | Not used. G7-many makes 101 real results. |
| N1 | A success clears | Cases G11-error for a key and G12-fade for the time. Unit in `browser/plugin-browser.test.ts`, titled `TUI-S61`: 9.9 and 10 seconds, a key, a paste, a click, the wheel, and a closed browser. |
| N2 | An error stays until its page changes | Case G11-error. Unit in `browser/plugin-browser.test.ts`, titled `TUI-S61`: 30 seconds without input, another page, Back, another tab, typing, the scope, and a new result. |
| N3 | `See Messages.` after an error that can be tried again | Cases Y1-fetch, Y2-install, Y4-remove and Y6-market, and W7-unread. Unit in `browser/notice-rows.test.ts` for a row that has no room for it, and in `browser/plugin-browser.test.ts` for errors without a Retry. |
| N4 | At most two rows | Cases R13-overflow and R14-long. Unit in `browser/notice-rows.test.ts`. |
| N5 | A long success starts with `See Messages.` | Cases R13-overflow and R14-long. Unit in `browser/notice-rows.test.ts`, also for a long error. |
| N6 | The notice and its click | Cases Z1-key and Z2-click. Unit in `browser/plugin-browser.test.ts`: the rows "reload notice" of the `TUI-S83` table, and the tests titled `PBO-06` for the first and last cell, a row without a due reload and a result of two rows. |
| N7 | Ctrl+R on every page while a reload is due, and only then | Cases Z1-key and Z3-settings. Unit in `browser/plugin-browser.test.ts`, titled `PBO-06`: a list, a search field and a page, with and without a change. |
| N8 | Which results make a reload due | Fetch never does: the page and the list of X1-fetch have no notice after it, and unit in `browser/plugin-browser.test.ts`, under "Fetch". For the other commands: unit in `browser/plugin-browser.test.ts`, "a result with reload … counts after the browser closed". |
| F1 | `Fetch` on a plugin page | Cases X1-fetch, X2-none and X5-fail. Unit in `handlers/plugin/browse.test.ts`, "offers Fetch for" and "offers no Fetch for", for each kind of source. The rows of `Fetch` in the `TUI-S83` table for its key and its click. |
| F2 | `Fetch plugins` on a marketplace page | Case X6-market. Unit in `browser/plugin-browser.test.ts`: a marketplace with and without a source, one in both scopes, and the rows of `Fetch plugins` in the `TUI-S83` table. |
| F3 | A form that only names its scope runs at once | Case X1-fetch without a form, case X3-scope with one. |
| F4 | The scope page of `Fetch plugins` | Cases X7-all and X8-none. Unit in `browser/plugin-browser.test.ts`: sources in both scopes, in Project alone and in User alone, and `Actions ^A` from the search field and without a source. |
| F5 | Results of a fetch | One plugin: cases X1-fetch and X5-fail. Unit in `handlers/plugin/browse.test.ts` for available, partially available, unavailable, nothing new and failed. Several plugins: cases X6-market, X7-all, X9-cancel and X12-lock. Unit in `browser/operation.test.ts` and in `handlers/plugin/browse.test.ts`, titled `PBC-05`, for each row of the table of results. |
| F6 | A failed fetch | Case X5-fail. Unit in `handlers/plugin/browse.test.ts` and `browser/plugin-browser.test.ts`, titled `PBO-04`, for a source with a password, a private path, and lists that cannot be read after it. `Retry`: cases Y1-fetch and Y6-market. |
| F7 | The scope in the result | Case X3-scope. Unit in `browser/plugin-browser.test.ts`, "a fetch in one of two scopes". |
| F8 | The page after a fetch | Cases X1-fetch, X2-none and X4-keep. |
| F9 | An unavailable plugin leaves the selection | Phase 4 |
| R1 | Retry needs an error and a stored intent | Cases Y1-fetch and Y6-market: the failure has `Retry`, its later success has none. Case W7-unread for a change. Unit in `browser/retry.test.ts`, "a message that may not be tried again offers nothing". |
| R2 | Retry of an install | Case Y2-install. Unit in `browser/retry.test.ts`: each install that is offered again, and each that is not. |
| R3 | Retry of a fetch | Cases Y1-fetch, Y5-canceled and Y6-market. Unit in `browser/retry.test.ts` for a source, a plugin or a marketplace that is gone, and for a fetch of many. |
| R4 | Retry of a change needs the record and its declaration | Cases Y3-gone and Y4-remove. Unit in `browser/retry.test.ts` for each operation, with and without the declaration. |
| R5 | Disable only while enabled, Enable only while disabled | Case Y3-gone. Unit in `browser/retry.test.ts`, "an enable of an enabled plugin" and "a disable of a disabled plugin". |
| R6 | Retry checks again, returns to Messages, then runs. A removal asks first | Cases Y3-gone and Y4-remove. Unit in `browser/plugin-browser.test.ts`, under "Retry of a fetch" and "Retry of a change": the arguments of both attempts for each operation, a changed offer, a new preview, and catalogs that cannot be read. |
| R7 | After a retry the list starts at its top | Cases Y1-fetch and Y6-market: the new result is first and has the marker. |
| S | `Reload now` | Case Z3-settings. Unit in `browser/plugin-browser.test.ts`: the tests titled `TUI-S5` and `PBO-06` about Settings, and the rows of the `TUI-S83` table for the item and its note. |
| S | Autoapply | Phase 7 |
| S | Import, Reset, Help | Closed in Phase 8. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) |

## Reviewed differences

| Reviewed difference | Decision |
| --- | --- |
| Reload now closes the browser on the pin and reloads nothing | The pin has no Pi behind it. Only Pi runs the steps after it. |
| Pi keeps the notice after a refused or failed reload, the pin forgets it on Ctrl+R | T-03-02: no code can see that a reload failed, so only a new load of the extension ends the notice. |
| The message of a fetch has `/claude:plugin info --fetch` on the pin and `/claude:plugin fetch` in Pi | PBC-05: both commands do the same. Pi names the one that it runs. |
| A failed fetch gives the reason of the command, such as `source missing`. The pin always says `source unreachable` | The command knows the reason. The fixture names it for the pin. See "A failure on both sides". |
| After a failure the pin keeps the form or the question. Pi leaves it, with the marker on the action that failed | 03-04: a result shows on the page of its subject. See "A failure on both sides". |
| The pin repeats an install at once when its offer changed. Pi opens the form | T-03-26: a user must see what they install. No compared frame has a changed offer. |
| A marketplace in both scopes: the pin opens a form with Scope. Pi fetches in the scope of the page and names it in the result | The page already names its scope. No compared frame has such a marketplace. Unit in `browser/plugin-browser.test.ts`, "a fetch names the scope when the other scope has the marketplace too". |
| Only Pi has the row with the progress and `Cancel ^X`, `Canceling…`, and the result `Fetched 1 of 2 plugins.` | The pin finishes a fetch at once and has no result for a fetch that ended in part. |
| Z3-settings needed three more Down keys on the pin to reach `Reload now` | This difference ended when Phases 7 and 8 supplied the rows above it. |
| At an odd number of rows the pin leaves out the spare row of a list only when every message takes two rows. Pi looks only at the messages in view | PBC-07: Pi must not format every message to draw a page. No case has such a list, so no frame differs. |
| The pin keeps the timer of a result from the end of the operation. Pi starts it with the first frame that shows the result | A terminal below 60 by 20 hides the result, and the user must be able to read it. No compared frame depends on it. |
| The pin starts each browser without messages and has one fixed catalog | G5-gone and G8-reopen run in Pi from the step that needs more. |

No count in the strip differs between the pin and Pi in any compared frame.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBO-06. The browser must never drop the reload notice before Pi has reloaded, and no text may claim a reload that did not happen | `browser-session.ts` has no code that clears the flag. Case Z4-busy, and the unit tests in `register.test.ts` titled `PBO-06`. Only Pi itself prints that it reloaded |
| PBO-06. No text may ask the user to restart Pi (NFR-2) | The refusal names Reload now and `/reload`. The notice and Settings name Reload now |
| PBO-04. A message must never hold a credential, and its content must never reach a file, a session entry or the debug log | `report` in `plugin-browser.ts` is the only code that makes a message. It sends every line and command through `shownText`. Unit in `browser/shown-command.test.ts`, and "a refusal with credentials and paths" in `browser/plugin-browser.test.ts`. `browser-session.ts` and `message-rows.ts` import no file, session or log function |
| PBO-04. A shortened, timed out or replaced result must never hide a failure | `noticeRows` puts the mark first, so no cut takes it. Only a success starts the timer. `finish` stores the message through `report` as soon as the command ends, before it reads the lists or draws the result, and only `Dismiss message` and `Clear` remove one. Cases R8, R13-overflow and G11-error. Unit in `browser/notice-rows.test.ts` |
| PBO-04. A user must never lose the history by one key | `Ctrl+L` only opens a question, and Cancel is selected. `clear` has one caller, the button `Clear`. Cases G9-cancel and G10-clear |
| PBO-04. The browser must never run the command that a message shows, and no function takes such a text as input for an operation | `Open plugin` reads `selection`, which holds typed values. `commands` is read in `message-rows.ts` only |
| PBO-02. A late result must never take the page, the focus or a typed text of the user, and it must never run an action | `finish` in `plugin-browser.ts` calls `showResult` only while the user stands on the `Position` that started the operation. `renew` keeps the pages and finds each marker by id or label. Input waits only when another record came under the marker. Cases W3-late and W6-away |
| PBO-03. Closing must never stop an installation change half way, and no text may say that it was canceled | `settle` waits for the whole operation, and only a fetch has something to stop: `begin` in `plugin-browser.ts` makes an `AbortController` for the action `fetch` alone. A toggle whose read has not ended starts no command. `Cancel` of the question about the running removal says `Still uninstalling …`. Case W4-closed. Unit in `browser/plugin-browser.test.ts`, "an installation change has no Cancel, no control and no key for it" |
| PBO-03. The browser must never say that a fetch was canceled when it had ended, or for a change of an installation | `fetchReport` in `operation.ts` counts only the events of the loop, and `outcomeOf` in `orchestrators/plugin/fetch.ts` calls a source canceled only when it failed after the stop. Unit in `browser/plugin-browser.test.ts`, "a fetch that finished before the stop keeps its result" and "a fetch whose command ended cannot be canceled while the lists are read" |
| PBO-03. The abort scope must surround the call of the fetch handler and nothing else | `selectedHandler` in `handlers/plugin/browse.ts` has the only call of `runWithGitAbortSignal` in the browser. Unit in `handlers/plugin/browse.test.ts`, "Cancel stops the git commands of the fetch alone": a real git before and after the fetch runs to its own end |
| PBC-05. The output of the typed fetch must not change | The loop takes the control as an optional value, and the router never passes one. `test/orchestrators/plugin/fetch.test.ts` keeps every older case unchanged. All scenarios of `features/plugin/fetch.feature` pass unchanged |
| PBC-05. The browser must never offer Fetch for a folder plugin, nor for a pinned plugin that is here | `offers` in `handlers/plugin/browse.ts` is the only code that decides it, from the status and the source of the catalog. Case X2-none and the unit table of sources |
| PBC-05. The browser must have no second way to fetch beside the typed command | `register.ts` makes one fetch handler and gives it to both. `handlers/plugin/browse.ts` calls it behind the scope check and the generation check, and takes from the git code only the scope that stops a command. For several plugins it passes `@marketplace`, `--scope` or nothing, and the handler parses that as typed |
| PBO-05. Retry must never remove a plugin without a new question | `startAgain` in `plugin-browser.ts` sends an uninstall to `askAgain`, which opens the question and starts nothing. Only the button `Uninstall` submits it, with the preview that the question shows. `Message.selection` has no place for a preview. Case Y4-remove. Unit in `browser/plugin-browser.test.ts`, under "Retry of a change" |
| PBO-05. Retry must never act in another scope or configuration than the first attempt, and never run a command text | `startAgain` passes the stored `selection`. A fetch of many gets only fewer sources. No function takes `commands`. Case Y2-install. Unit in `browser/plugin-browser.test.ts` compares the arguments of both attempts for each operation, and in `handlers/plugin/browse.test.ts` the text that the handler gets |
| PBO-06. No document may tell the user to start Pi again to recover from a failed reload | "plugin browse" in `README.md` and `README.es.md` names `/reload`. `docs/interactive-tui-harness.md`, `CHANGELOG.md` and the texts of `edge/browser/` name no restart |
| PBO-04. The evidence must never hold a credential, a token or a real home folder | **Accepted on 2026-12-25 for paths of this checkout.** The local reports hold them, and the checkout lies in the real home folder. See "Finding: paths of the checkout in the reports" under "Final evidence". Case Y7-secret uses an invented user, password and token |

## Flagged assumptions

The edge probe could not classify these three requirements. Each text says what the work assumes and what nothing proves.

- PBO-06: a refused and a failed reload need no more than a notice that stays, the text of the browser and the error line of Pi. Pi has no way to force `Reload failed`, so nothing proves what a reload that fails halfway leaves behind.
- PBO-04: "session Messages" means one Pi process between two reloads. The history is in memory and has no upper limit. Nothing measures the memory of a very long session.
- PBO-03: Fetch is the only operation that a user can cancel, and a canceled fetch changes no installation. After Cancel the ssh check (3 seconds at most) and a local git command run to their own end. The stop was tried with one git, on Linux, with a host on the same computer.

One more limit has no row above. Retry reads the lists right before it runs, and another Pi can still act between that read and the lock of the command. The command then decides under its lock, as it does for a typed line.

## Pi only

The pin draws screens and has no Pi behind it. It cannot show these results, so only Cucumber in a real Pi and unit tests prove them.

| Behavior | Proof |
| --- | --- |
| The same Pi has the new skill, or has it no longer, after Reload now | Cases Z1-key, Z2-click and Z3-settings ask the running Pi for its skills before and after. |
| A busy Pi refuses, and the text names the next step | Case Z4-busy. Unit in `handlers/plugin/reload.test.ts` for both texts. |
| The notice survives closing the browser and a refused, rejected or empty reload, and ends with a new load of the extension | Case Z4-busy. Unit in `register.test.ts`, titled `PBO-06`. |
| The browser asks for the reload once, and only after its view is gone and its last operation has ended | Unit in `handlers/plugin/browse.test.ts`, titled `PBO-06`. During an operation Ctrl+R, the notice and Settings only say what still runs, so no reload can start then: case W2-busy, and unit in `browser/plugin-browser.test.ts`, the four rows "Reload now" of "a second operation while one runs". |
| A failed refresh keeps the old lists, and each operation still reads its offer again before it acts (T-03-12) | Case R8. Unit in `browser/plugin-browser.test.ts`, "a refresh that fails after an operation", and in `handlers/plugin/browse.test.ts`: an offer that changed after the failed refresh is refused. |
| The browser works while a command runs, and only one command runs | Cases W1-move and W2-busy. The pin has no time between an action and its result. Unit in `browser/plugin-browser.test.ts`, under "free use while an operation runs" and "a second operation while one runs", for every action, choice and button. |
| A second browser of the session names the operation that runs, refuses another one, and gets the result | Case W9-reopen. Unit in `browser/plugin-browser.test.ts`, also for a fetch that closing canceled: the row says `Canceling…` without `Cancel`. |
| A browser below another one keeps the operation that the upper one started | Case W10-below. Unit in `browser/plugin-browser.test.ts`, "Escape over an older result does not allow another installation" and "… Reload now". |
| Closing a browser ends only the fetch that it started, and the browser below gets the later results | Cases X15-below and W10-below. Unit in `browser/plugin-browser.test.ts`, under "browsers above one another". |
| Info and the page of a plugin show what an operation changed, wherever the user stands | Case X14-info. Unit in `browser/plugin-browser.test.ts`, under "pages that are open when an operation ends", and in `browser/open-pages.test.ts`. |
| A wrapped name cannot look like a marked row below a result | Case C11-forged. Unit in `browser/notice-rows.test.ts`. The row `Cannot read <marketplace>` has a unit test in `browser/plugin-browser.test.ts` and no scenario, because it has the same quote and only the name differs. |
| An open message shows the line that a failed refresh adds | Unit in `browser/plugin-browser.test.ts`, "an open message shows what a failed refresh adds to it". No scenario: the harness cannot open the page between the end of a command and the end of a failing refresh. |
| A late result keeps page, marker, search text and caret | Cases W3-late, W6-away and X13-mark. Unit in `browser/plugin-browser.test.ts` for a success, an error and a failed refresh, on a list with an open field and on the page of another plugin. |
| Closing during a change lets the command finish, and the next browser has its message and the notice | Case W4-closed. Unit in `browser/plugin-browser.test.ts`, titled `PBO-03` and `PBO-04`, also for a refusal, an unexpected failure, and a toggle whose read had not ended (no command runs). |
| Space changes a plugin on its list, also when it cannot be read | Cases W5-toggle and W7-unread. The pin draws no page for it either, but it reads nothing and cannot fail to read. |
| A fetch asks the git host only after Enter, once, and never when a page, Info or the lists are read (NFR-5) | Cases X1-fetch, with the log of the host at each step. Unit in `handlers/plugin/browse.test.ts`, titled `NFR-5`. |
| Cancel ends the running git command, and nothing after it begins | Cases X9-cancel and X10-again, with the log of the host. Unit in `test/orchestrators/plugin/fetch.test.ts`. |
| Closing ends a running fetch, and its message waits for the next browser | Case X11-closed. Unit in `browser/plugin-browser.test.ts`, "a fetch stops when … closes the browser, and keeps its message". |
| A held lock fails only the plugins of its scope | Case X12-lock, with a real lock of another process. |
| A failed fetch leaves the copy that was there, the configuration and the record | Case X5-fail. |
| Retry decides on data that it read anew, when the message opens and when Retry is chosen | Case Y3-gone, where another Pi settles the failure while the message is open. Unit in `browser/plugin-browser.test.ts`, titled `PBO-05`. |
| Retry after a cancellation asks the host only for the rest | Case Y5-canceled, with the log of the host. |
| No credential of a source in the terminal, after a real refusal | Case Y7-secret looks at the whole output of the terminal. |
| A reload that fails halfway | Not proved. Pi has no way to force it, so a unit test only covers that the notice stays when `reload()` rejects. |

## Where the two sides are not compared

"Pi only" lists the behaviors that the pin cannot show. The routes of these cases therefore stop early or take another way in the comparison:

| Cases | What the comparison shows instead |
| --- | --- |
| Z4-busy, G5-gone, G8-reopen, G12-fade, R8 | The same screens up to the step that needs a real Pi, a second process or time |
| W1-move to W6-away | The same keys, but each operation has ended before the next key |
| W7-unread | Disabling `lib` with success, and its message |
| W8-gone | The same page and install form, with the marketplace still there |
| W9-reopen | The installation up to the end of the first browser |
| W10-below | The failed installation in the lower browser, and Escape |
| C11-forged | The same failure for `app`, because the comparison knows the checkbox of that name and not of a crafted one |
| G13-market | The way from the message to the plugin, and its installation. The route ends there, because the pin then draws selection boxes in the catalog |
| X13-mark | A complete fetch on the page of an installed plugin, a move of the marker, and the message |
| X14-info | A complete fetch, then Info and the page behind it. The text of Info is compared, but Info opens after the fetch |
| X15-below | A complete fetch, and going back |
| Y8-dependency | The first failure and its message, with a declared `lib` |
| Y9-refused | A complete fetch with its message |
| X5-fail | A fetch on the page of an installed plugin, with success |
| X9-cancel, X10-again, X11-closed, X12-lock | The nearest page on both sides: a row of the scope page, two fetches, and closing after a result |
| Y3-gone | The first failure alone |
| Y5-canceled, Y7-secret | A complete fetch with its message, and the page and Info of a remote plugin |
| Z1-key, Z2-click, Z3-settings, Z5-journey | The last step closes the browser. What Pi loads then is checked in Pi only |

## Allowances that stay in the comparison

I read every rule of `scripts/tui-compare.mjs` and `scripts/tui-scenarios.mjs` on 2026-12-25. No rule is due in Phase 3, and none hides a control of this area.

| Rules | End |
| --- | --- |
| Selection checkbox, its columns and its description row, `Space select`, Partial, Map model, `PgUp/PgDn info` and the rows that they take from a form, `Install` and its Partial note on the page of a partial or a remote plugin (`omitOffer`) | Phase 4 |
| `Actions ^A` on Installed where no plugin comes from git, Update now, Reinstall and its spare row, Update plugins, Reinstall plugins, Keep data, Prune and its removal keys, `Prune unused dependencies` | Phase 5. All gone on 2026-12-27, see [05-CASES.md](../05-installed-plugin-management/05-CASES.md) |
| `Bootstrap ^B`, `Add marketplace ^N`, marketplace `Actions ^A`, Update marketplace, Enable autoupdate, Remove marketplace, and the sentences that name them | Phase 6 |
| The tab Pending in the full and in the compact strip, and `Autoapply` on Settings | Phase 7 |
| `? help`, and `Import`, `Reset` and `Help` on Settings | Closed in Phase 8. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) |

`stepToShown` skipped rows in this table until the final exception ended in Phase 8.

These rules have no end, because each is a decided difference:

- D-PBT-06: the marker of a question in a terminal without inverse styling.
- D-PBT-07: installed names in alphabetical order on the page of a marketplace.
- PBC-04: the line `Dependencies:` in Info, and `Requires mcp` where the pin names the MCP implementation.
- PBC-05: `nameFetch`, the command of a fetch in Messages.
- PBO-05: `leaveFailure`, the page after a failed operation.

## Source audit

"Covered" means that a case or a unit test fails without the behavior. Rows of the inventory have their proofs in the table above.

| Source | ID | Required outcome | Status | Proof |
| --- | --- | --- | --- | --- |
| Goal | 1 | Fetch only for sources that need it. One, a marketplace and all. A failure keeps the data | Covered | X1 to X8, X12 |
| Goal | 2 | Progress, free navigation, no second operation, late results, Cancel | Covered in Pi only | W1 to W7, X9 to X11 |
| Goal | 3 | Short feedback, Messages with counts, scope, details and command, Clear on Cancel | Covered | G1 to G12, R13-overflow, R14-long |
| Goal | 4 | Open plugin reads again. Retry keeps its choices, skips what is done, and asks before a removal | Covered | G4, G5, Y1 to Y6 |
| Goal | 5 | Reload notice without Pending, Settings, Reload now with the new plugin active, a way out of a failure | Covered. A failure halfway through a reload cannot be forced | Z1 to Z5, "Flagged assumptions" |
| Requirement | PBC-05 | Fetch | Covered | X1 to X8, X12, Z5 |
| Requirement | PBO-02 | Work in progress and late results | Covered in Pi only | W1 to W7 |
| Requirement | PBO-03 | Cancel, and an honest result | Covered in Pi only | X9 to X12, Y5, W4 |
| Requirement | PBO-04 | Feedback and Messages | Covered | G1 to G12, Y7 |
| Requirement | PBO-05 | Open plugin and Retry | Covered | G4, G5, Y1 to Y6 |
| Requirement | PBO-06 | Reload notice and Reload now | Covered. See Goal 5 | Z1 to Z5, G8 |
| Decision | D-01 | Where Fetch shows | Covered | X1, X2, X6, X7, X8. Unit tables of sources in `browse.test.ts` |
| Decision | D-02 | The handler of the typed command behind its gates | Covered | Unit in `browse.test.ts`: "an action behind the browser is refused when both scopes come to share one folder", "rechecks state generation before invoking the Info handler", and the results of the handler, titled `PBC-05` |
| Decision | D-03 | New rows, Info, filters and counts. View state stays | Covered | X1, X4, X5, R8 |
| Decision | D-04 | The row of the running operation, with a count | Covered in Pi only | W1, X9 |
| Decision | D-05 | Free navigation, a refused second action, no queue | Covered in Pi only | W1, W2 |
| Decision | D-06 | A result never moves a user who went elsewhere | Covered in Pi only | W3, W4, W6 |
| Decision | D-07 | Only Fetch has Cancel | Covered in Pi only | X9. Unit, "an installation change has no Cancel, no control and no key for it" |
| Decision | D-08 | Three groups, `⊘`, Retry for the rest | Covered in Pi only | X9, Y5 |
| Decision | D-09 | Closing cancels a fetch and no other operation | Covered in Pi only | X11, W4 |
| Decision | D-10 | When a result clears, two rows, `See Messages.` | Covered | G11, G12, R13-overflow, R14-long |
| Decision | D-11 | Every result, newest first, full count | Covered | G2, G3, G7 |
| Decision | D-12 | The history lives until a reload and stays off the disk | Covered in Pi only | G8. `browser-session.ts` writes nothing |
| Decision | D-13 | Text, scope and safe command. The browser never runs it | Covered | G4, Y7. Unit in `shown-command.test.ts` |
| Decision | D-14 | Clear asks first, one message can go alone | Covered | G6, G9, G10 |
| Decision | D-15 | Only visible rows are formatted | Covered | Unit titled `PBC-07` in `plugin-browser.test.ts`, with thousands of messages |
| Decision | D-16 | Open plugin reads the catalog | Covered | G4, G5 |
| Decision | D-17 | When Retry shows, checked twice | Covered | Y1 to Y6. Unit in `retry.test.ts` |
| Decision | D-18 | The same scope and configuration, no finished target, a new question | Covered | Y2, Y4, Y5 |
| Decision | D-19 | The notice shows after a change, never after a fetch, and stays | Covered | Z1, Z4, X1, W4 |
| Decision | D-20 | Settings with Reload now | Covered | Z3 |
| Decision | D-21 | The browser closes, then Pi reloads, and the browser stays closed | Covered in Pi only | Z1, Z2, Z3, Z5 |
| Decision | D-22 | A refused reload keeps the notice and names the next step | Covered. A failed reload in a unit test only | Z4. Unit in `reload.test.ts` and `register.test.ts` |
| Decision | D-23 | The order of the tabs | Covered | Z3, G1 |
| Edge | PBC-05, in parallel | Another process holds a scope, or another list read ends late | Covered in Pi only | X12. Unit in `browse.test.ts`, "a read of the lists that ends late leaves the offers of a newer read as they are" |
| Edge | PBO-02, twice | A second press while an operation runs starts nothing | Covered in Pi only | W2 |
| Edge | PBO-02, in parallel | A result meets a user on another page, or a closed browser | Covered in Pi only | W3, W4, W6 |
| Edge | PBO-03 | A fetch that is stopped | Covered, with one assumption | X9, X10, "Flagged assumptions" |
| Edge | PBO-04 | How long the history lasts | Covered, with one assumption | G7, G8, "Flagged assumptions" |
| Edge | PBO-05, twice | A second Retry after the first one succeeded | Covered | Y2, Y3 |
| Edge | PBO-05, in parallel | Another Pi settles the failure first | Covered up to the last read | Y3, "Flagged assumptions" |
| Edge | PBO-06 | A refused or a failed reload | Covered, with one assumption | Z4, "Flagged assumptions" |
| Research | Progress and stop | The loop reports each target, and the stop reaches git alone | Covered | X9. Unit in `test/orchestrators/plugin/fetch.test.ts` |
| Research | Reads and writes during a fetch | Info and lists are read while a fetch runs | Covered | W1 for an install. Unit under "free use while an operation runs", and "stops a fetch while a page is read, which then opens" |
| Research | Which plugins can be fetched | The same rule as the typed command | Covered | X2, X8, the unit tables of sources |
| Research | Who owns the history | One session for each load of the extension | Covered | G8, Z4. Unit in `browser-session.test.ts` and `register.test.ts` |
| Research | What Pi does on reload | The browser closes first, and a busy Pi refuses | Covered in Pi only | Z1, Z4 |
| Research | The input lock and its races | Input stays free, and no late result takes it | Covered in Pi only | W1 to W7 |
| Research | Inventory of the prototype | G, N, F, R and S | Covered. G7 with several commands and F9 belong to Phase 4 | "Inventory rows" |
| Research | Retry in Pi | The confirmed offer is compared again | Covered | Y2, Y4. Unit under "Retry of a change" |
| Research | The Cancel key | Ctrl+X, in the row of the progress, also for the mouse | Covered in Pi only | X9. Unit in `plugin-browser.test.ts`, "stops a fetch once and waits for its result" |
| Research | The evidence tools | No old rule left, faults for each case | Covered | "Allowances that stay in the comparison", the fault runs, the self-test |
| Research | The shown command | Built from names, redacted, never run | Covered | G2, Y7. Unit in `shown-command.test.ts` |
| Research | Threat patterns | Credentials, false rows, changed targets, processes left behind | Covered | Y7, X9, X10, Y3. Unit titled `PBO-04` and `PBO-05` |

## Evidence

### Reload now and Settings

All runs were on 2026-12-24 on Linux. The comparison ran on revision `0326e2f5`, the Cucumber runs on `167a2e6e`. Between them only one expected text in install-results.feature changed, which the comparison does not run. The commits after them change the ledger and planning files.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 149 of 149 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 40 of 40 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 348 of 348 cells, 4,302 steps, none failed. 5 minutes in three parts: `/var/tmp/pbt/pi-tui-compare-VyOJiU`, `-5g0kGd` and `-dSeCky` |
| Cucumber with faults | adapter 185 of 185 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 185 of 185, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.aF515Z` |
| Ledger | 191 rows, and the replay of the reports is equal to it. Four rows are new. 36 older rows have a new digest, because their text has the new notice, and N3 because it crosses Settings. No older row has another step, fault or assertion |

Z1-key, Z2-click and Z3-settings also matched at 60 by 20, 61 by 21, 79 by 24, 80 by 24 and 100 by 32 in dark, light and monochrome, 48 cells with the default size, on revision `a3fbd45f`. The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

The first recording found one scenario that the change had made wrong. R8 opened the browser again after an install and expected no notice. That was right while each browser forgot its changes. It now expects the whole page with the notice (`167a2e6e`). The reports of that recording are in `/var/tmp/pbt/browser-cases.l7Akua` and prove nothing for the ledger.

### Messages

All runs were on 2026-12-24 on Linux. The comparison ran on revision `8c11be2f`, the scenarios and the Cucumber runs on `809f8660`. Between them only N3 in search.feature and the note of its route changed, and neither is part of a frame.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 157 of 157 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 40 of 40 |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 364 of 364 cells, 4,770 steps, none failed. Four parts: `/var/tmp/pbt/pi-tui-compare-CQutZB`, `-UAP2HA`, `-WnMIt0` and `-6INSnh` |
| `tui-compare.mjs`, G1 to G6 at 60 by 20, 61 by 21, 79 by 24, 80 by 24 and 100 by 32 in dark, light and monochrome, and at the default size | 96 of 96 cells |
| Cucumber with faults | adapter 193 of 193 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 193 of 193, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.dOVuze` |
| Ledger | 199 rows, and the replay of the reports is equal to it. Eight rows are new. Of the older rows only N3 changed, because it now crosses Messages |

The first full run of the shared scenarios found N3: Shift+Tab from Settings now reaches Messages before Marketplaces. The scenario now reads the empty text of Messages there (`809f8660`).

### Feedback, its time, and Clear messages

All runs were on 2026-12-24 on Linux, on revision `0861d36c`. The commits after it change a unit test, the ledger, the harness guide and planning files.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 160 of 160 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 39 of 39. The test of the long result page is gone with its rule |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 372 of 372 cells, 4,910 steps, none failed. Four parts: `/var/tmp/pbt/pi-tui-compare-xBrmoC`, `-dXtTRd`, `-gGiWKz` and `-GZUriA` |
| `tui-compare.mjs`, five more sizes in dark, light and monochrome, and the default size | 16 cells each for G9-cancel, G10-clear, G2-list, G3-scope, R13-overflow, R14-long, R14-short and G11-error, all matched |
| Cucumber with faults | adapter 197 of 197 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 197 of 197, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.duBVbu` |
| Ledger | 203 rows, and the replay of the reports is equal to it. Four rows are new. R8, R13-overflow, R14-long, G2-list and G3-scope have a new digest, because their steps changed. In 129 other rows only the line of the assertion moved |

### Operations

All runs were on 2026-12-24 on Linux, on revision `b874d94f`. The commits after it change the fault rows, the ledger and planning files.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 160 of 160 shared scenarios on the pin. No new scenario runs there |
| `tui-compare.mjs --self-test` | 39 of 39 |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 386 of 386 cells, 5,074 steps, none failed. 380 cells are different, because six cases have 60 by 20 as their default size and ran twice. Four parts: `/var/tmp/pbt/pi-tui-compare-rVSue2`, `-fVrrzo`, `-8rbnTR` and `-3Fa3Me` |
| `tui-compare.mjs`, W1 to W7 at five more sizes in dark, light and monochrome, and at the default size | 112 of 112 cells |
| Cucumber with faults | adapter 204 of 204 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 204 of 204, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.qPwIqV` |
| Ledger | 210 rows, and the replay of the reports is equal to it. Seven rows are new. No older row changed |

No older scenario needed a correction. The one that closes the browser during an operation uses Ctrl+C.

The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

### Fetch

All runs were on 2026-12-24 and 2026-12-25 on Linux, on revision `1e336a2f`. The commits after it change only documents.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 164 of 164 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 41 of 41 |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 396 of 396 cells, 5,238 steps, none failed. 390 cells are different, because six cases have 60 by 20 as their default size. Four parts: `/var/tmp/pbt/pi-tui-compare-kYUXeN`, `-lzeQtT`, `-2eu4pa` and `-KnuPdL` |
| `tui-compare.mjs`, X1 to X5 at five more sizes in dark, light and monochrome, and at the default size | 80 of 80 cells. Four parts: `/var/tmp/pbt/pi-tui-compare-5Ez2yc`, `-nHyQyo`, `-vonGOZ` and `-5HrRLp` |
| Cucumber with faults | adapter 209 of 209 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 209 of 209, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.gH2viI` |
| Ledger | 215 rows, and the replay of the reports is equal to it. Five rows are new. D11 has a new digest, because its keys go to Info with End. No older row has another step, fault or assertion |

The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

### Fetch many plugins

All runs were on 2026-12-25 on Linux, on revision `b24e7677` with the changes of the evidence commit, which touches only scripts, one more step of X9 and documents.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 167 of 167 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 42 of 42 |
| `tui-compare.mjs`, X6 to X12 at five more sizes in dark, light and monochrome, and at the default size | 112 of 112 cells: `/var/tmp/pbt/pi-tui-compare-Ctjy26` |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 410 of 410 cells, 5,452 steps, none failed. 408 were asked for, and K10-refuse adds a second cell to each of its two. 404 cells are different, because six cases have 60 by 20 as their default size. Four parts: `/var/tmp/pbt/pi-tui-compare-xHYvcd`, `-XDbutk`, `-siApCu` and `-P369hc` |
| Cucumber with faults | adapter 216 of 216 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 216 of 216, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.QIIksy`. The fault of X12-lock got its own name after that. Its new row comes from another run of the seven cases, 7 of 7 with and without their fault: `/var/tmp/pbt/browser-selected.GL2eUE` |
| X9-cancel, X11-closed and X12-lock, three times in a row | 9 of 9 |
| Time from Ctrl+X to the result in X9 | 2,052, 2,042 and 2,050 ms. Pi waits one second after it asks git to end and one more after it kills the process group, also when git ends sooner |
| Ledger | 222 rows. It is equal to the replay of the reports. Seven rows are new. W1-move and W2-busy only have a new line number of their step. No older row has another step, fault, assertion or digest |

The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

### Retry

All runs were on 2026-12-25 on Linux, on revision `3e562819`. The commits after it change only the ledger and documents.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 172 of 172 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 44 of 44 |
| `tui-compare.mjs`, Y1 to Y7 at five more sizes in dark, light and monochrome, and at the default size | 112 of 112 cells: `/var/tmp/pbt/pi-tui-compare-8ZDnZj` |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 418 of 418 cells, 5,639 steps, none failed: `/var/tmp/pbt/pi-tui-compare-rOOyw3`. 422 were asked for. Six cases have 60 by 20 as their default size, and one run takes such a cell once. K10-refuse adds a second cell to each of its two |
| Cucumber with faults | adapter 223 of 223 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 223 of 223, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.qtcfhS` |
| Ledger | 229 rows. It is equal to the replay of the reports. Seven rows are new. X5-fail, X9-cancel, X10-again, X11-closed, X12-lock and W7-unread have a new digest, because their failures now point to Messages or offer Retry. X11-closed, W4-closed, G2-list, G7-many, G8-reopen, G10-clear, R13-overflow and R14-long have a new line number, because messages.steps.ts has one more step above theirs. No older row has another step, fault or assertion |

The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

## Final evidence

This evidence is from the code after the fixes of the code review, of the security audit and of the phase verification. It replaces earlier full runs on `711c5b3c` and `55184202`, which also passed.

All runs used revision `8730b050163a7b746d60109c74fe1e59f976bf41` with Node v26.15.1 on Linux, on 2026-12-25. No file of the repository changed between the first run and the last one. The commits after it change only planning files.

| Check | Result |
| --- | --- |
| `tui-reference.mjs --probe` | 3 of 3, 32 seconds |
| `tui-scenarios.mjs` | 173 of 173 shared scenarios on the pin, 7 seconds |
| `tui-compare.mjs --self-test` | 44 of 44, 62 seconds |
| `npm run test:tui` | 2 of 2, dark and light, 18 seconds |
| `tui-compare.mjs`, every cell of `--all` in six parts | 3,562 of 3,562 cells, 41,183 of 41,183 steps, none missing, none twice, none failed. 1,708 seconds |
| Cucumber with faults | adapter 234 of 234 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 234 of 234 scenarios and 5,830 steps, builtin 6 of 6 and 119 steps |
| `tui-browser-cases.mjs --test-audit` | 6 of 6 |
| Ledger | 240 rows. The replay of the reports is equal to it, so no row changed |
| `npm run test:modules` | Exit code 0, on `d9d86f5a`. The commits after it change only documents |

Four Cucumber streams: `/var/tmp/pbt/browser-cases.J2aLlA`

Parts of the comparison: `/var/tmp/pbt/pi-tui-compare-AXlTB7`, `-2VGCEn`, `-qvwzgD`, `-PjnarU`, `-6bGfdA` and `-ZTllk3`. The logs of the other checks are in `/var/tmp/pbt/final-p3c`.

The comparison has 222 cases. 216 of them run in 16 cells: the default size, and 60 by 20, 61 by 21, 79 by 24, 80 by 24 and 100 by 32 in dark, light and monochrome. The five K4 cases and L6 lack the default cell, because they bring their own small terminal. K10-refuse adds a restored cell to each of its 16. A script built the list with the functions of `tui-compare.mjs` before the runs, and it was equal to the list of `--all`. After the runs I compared the six `matrix.json` files and each `run.json` with that list.

### Finding: paths of the checkout in the reports

**Accepted.** The plan asked to stop at a finding, and the earlier run stopped here. The new reports have the same property, and I searched them again. On 2026-12-25 the user chose the first option below: paths of this checkout may stand in local reports.

- The four Cucumber streams, the six parts of the comparison and one log hold paths of this checkout. The checkout lies in the real home folder, so its name is in them. The startup warning of Pi names its documents in `node_modules`, and stack traces name step files.
- No path of the home folder outside the checkout was found.
- No real credential or token was found. `password` stands only in the texts of steps, and `token=` only with invented values of the fixtures or masked.
- The reports are local and not committed. The ledger and the other files that this plan commits hold no path of the home folder.
- Older report folders have the same paths, among them `browser-cases.aF515Z` and `browser-cases.dOVuze`, which "Evidence" names.

| Option | Cost |
| --- | --- |
| Accept paths of the checkout in local reports | None now. It narrows the prohibition |
| Repeat the runs from a checkout outside the home folder | About 45 minutes, and work outside this worktree |
| Keep the counts and name no folder | The record loses the line with the Cucumber streams, and nobody can find the reports from it |
