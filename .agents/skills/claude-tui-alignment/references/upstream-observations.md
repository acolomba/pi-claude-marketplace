# Claude Code observation log

What each observed Claude Code version showed in its `/plugin` interface, newest first. An entry is evidence for its own version, fixture, and terminal size, and for nothing else.

When the installed version differs from the newest entry, observe again and add a section above it. Do not edit an older section to match a newer version. Give each section the version from `claude --version`, the date, the fixture, the renderer that `/tui` reported, and the terminal sizes. Write what you saw, and how: keys, mouse, text capture, or picture.

## 2.1.358 (2026-12-27)

Fixture: a local marketplace `acme` with 14 entries. `alpha` has its display fields only in `plugin.json`, `beta` and `gamma` have them in both places, `delta` is a bad entry (`strict: "yes"`), `r1` to `r5` have a remote source, `ctl` has control characters in its texts, and `long` has a display name of 150 letters. Terminal: tmux, 120 by 60. Keys went through tmux and the screens were read as text. Renderer: `/tui` fullscreen. No sign-in, no network.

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

Not observed: the same screens for a plugin that is off or that the catalog dropped.

## 2.1.353 (2026-12-19)

Fixture: the 45-plugin local marketplace of `study.sh`, no network, dummy API key. A second local marketplace of 3 plugins, with one long name and one long description, was added through the panel in a second session, for the add form, the search for an installed plugin, the long description on a details page, the list of installed components, and the section on two marketplaces. Terminal: tmux 3.8a, at 100 by 32, 80 by 24, and 60 by 20. Renderer: `/tui` reported `fullscreen`. Evidence is text captures after each key, and pictures of Discover, Installed, an installed plugin's details, and the removal confirmation. Mouse input was sent as terminal mouse reports.

Keys on the root views:

- Left and Right switch tabs and wrap at both ends. Tab and Shift+Tab switch tabs too. Left and Right also switch tabs from a plugin's details page, which leaves the page.
- Up from the first row of Discover moves to the search field. Up from the first row of Marketplaces moves to the tab row, where the footer reads `←/→ to switch · esc to close`. Down from the last row of Marketplaces wraps to the first. Down from the last plugin of Discover stays there.
- Page Down, End, and Home move the Discover list. A list that is scrolled shows `↑ N more` above it and `↓ N more` below it.
- A letter typed while the list has the focus starts a search with that letter. `/` moves to the search field without text.
- A switch to another tab and back drops the Discover checkboxes and returns the focus to the first row.

Search and Escape:

- In the search field, Left and Right move the insertion point in the text: `study`, Left, `X` gave `studXy`.
- The list filters on each key. With no match, the list reads `No plugins match "zz"` and the footer reads `esc to clear`.
- From a search field with text: the first Escape clears the text and keeps the focus in the field, the second moves the focus to the list, and the third closes the panel.
- With text in the field and the focus on the list, after Down, Escape closes the panel. It does not clear the text first.
- Discover does not list an installed plugin, and a search for its name matches nothing.

Install:

- Space checks a row as `[✔]`. The footer then shows `i to install N` and drops its `↑/↓ to navigate` item.
- `i` installs the checked plugins in the user scope at once, with no options and no confirmation. The panel closes and the transcript reads `✓ Installed 2 plugins. Plugins are now active.`
- Enter opens a details page: the name, `Marketplace:`, the whole description wrapped, `Will install:`, a trust warning, then `Install for you (user scope)`, `Install for all collaborators on this repository (project scope)`, `Install for you, in this repo only (local scope)`, and `Not now`. A choice installs, closes the panel, and prints `✓ Installed study-01. Plugin is now active.`
- At 80 by 24 the details page folds its text to `… +3 lines · pageup/pagedown to scroll` and keeps the warning and the four choices on the screen.

Installed:

- Rows are grouped under `Project` and `User` headings, the project group first, then `All 13 built-in plugins →`. A row reads `✔ study-01   Plugin  tui-study`. `f` moves a row to a `Favorites` group.
- Space marks a row `→ study-01   Plugin  will turn off · tui-study` and shows `Changes apply when you close this menu`. Space again removes the mark. A switch to another tab applies the mark, and the list then ends with `Show disabled (1)`, which Enter opens to `◯ study-01   Plugin  off · tui-study`. Escape closes the panel, and `/reload-plugins` runs by itself.
- An installed plugin's page shows `Status:`, `Marketplace:`, `Scope:`, `Version:`, the description, `Installed components:` with one line for each kind, then `Disable plugin` (or `Enable plugin`), `Add to favorites`, `Mark for update`, `Update now`, `Uninstall`, and `Back to plugin list`.
- `Uninstall` asks nothing. The list returns with `✔ Uninstalled study-01. Applies when you close this menu.` between the search field and the rows.
- `Mark for update` on a plugin from a local folder prints, under the actions, `✘ Local plugins can't be updated from here.` and `Edit the source at ./study-01`.

Marketplaces and Errors:

- The first row is `+ Add marketplace`. A marketplace takes two rows: `✔ tui-study   45 available · 1 installed · updated 2m ago`, then its source. The unreachable official directory reads `⚠ Anthropic Directory   not loaded`, then `Built in`.
- On a marketplace row the footer adds `u to update · d to remove`, or `d to turn off` for the built-in directory. `u` marks the row `will update`, shows `1 marketplace to update`, and the footer becomes `enter to apply changes · esc to cancel`.
- `d`, and `Remove marketplace` on the details page, open `Remove marketplace tui-study?` with `This will also uninstall 2 plugins and delete their settings and saved data:`, the plugin names, `Yes, remove`, and `No, cancel`. The focus starts on `No, cancel`.
- A marketplace's page shows `Source:`, `Available:`, `Installed:`, then `Browse plugins (45)`, `Update marketplace (last updated 12/19/2026)`, and `Remove marketplace`. `Browse plugins` opens a list under the marketplace's name with its own search field. An installed plugin stays in that list as `✔   study-02   installed`, with no checkbox, and the footer reads `esc to go back`. Escape from the details of an installed plugin that was opened from this list went to the Installed tab.
- `+ Add marketplace` opens a form in place of the tab row: `Marketplace source`, a text field that has the focus, and example lines for `GitHub:`, `SSH:`, `URL:`, and `Folder:`. The footer reads `enter to add · esc to cancel`. Enter with a folder path adds the marketplace and opens its plugin list.
- Errors lists `✘ Anthropic Directory` with the cause and a hint. The footer reads `enter to resolve`, and Enter opens that marketplace's page. Escape from there returns to Marketplaces.

With two marketplaces:

- Discover shows a row under the search field: `All 47 · tui-study 45 · second-market 2  (ctrl+s to filter by marketplace)`. Ctrl+S moves through All and each marketplace in turn.
- A description longer than the row is cut to one row and ends with `…`. A long plugin name is cut with `…`, and the marketplace name after it stays whole.
- At 60 by 20 the tab row wraps to two rows and the footer keeps `space to toggle · / to search · esc to close`. With the filter row on the screen, the two plugins of the second marketplace took one row each, with no description. Before the second marketplace was added, the one plugin that fit kept its description row.

Mouse:

- A click on a tab switches to it. A click on a plugin row moves the focus to it, and a second click on the same row does nothing more. A click on a checkbox moves the focus and does not check it.
- Three wheel notches moved the list by three plugins, and the focus moved to the first visible row.

Added on 2026-12-19 by a second session with the same fixture and sizes, from text captures after each key and pictures of a plugin's install page and an installed plugin's page:

- Any character typed while the Discover list has the focus starts a search, digits and `?` included: `2` gave `⌕ 2`, and `?` gave `⌕ ?`.
- With a search already in the field and the focus on the list, a typed character replaces the search: `study-2`, Down, `t` gave `⌕ t`. `/` empties the field and moves the focus to it. Up from the first row moves to the field and keeps its text, and the next character is added at the end.
- Enter in the search field moves the focus to the list and keeps the text. The first row keeps its `❯` marker while the search field has the keyboard.
- In the search field, Delete removes the character at the insertion point, Ctrl+W removes the word before it, and Ctrl+U at the end removes the whole text. Tab does nothing there.
- Page Down moves the focus by a page, not only the view: from `study-01` to `study-10`, then 8 plugins at a time. At the end it moves the focus to the last plugin. Page Up does the reverse. End and Home move the focus to the last and the first plugin.
- A click on the description row of a plugin moves the focus to that plugin, as a click on its name row does.
- Space on a Discover row changes only the checkbox and the footer. The list does not move.
- Up from `+ Add marketplace` moves to the tab row, and Enter there does nothing.
- An installed plugin's page puts one field on each row with the values in one column: `Status:       on`, `Marketplace:  tui-study`, `Scope:        user`, `Version:      1.0.0`. The labels are bold. A blank row separates the title, the fields, the description, the components, and the actions.
- A marketplace's page has the marketplace's name as its title, then `Source:`, `Available:`, and `Installed:`, each on its own row.
- The removal question lists `Yes, remove` and `No, cancel` as two rows under the text, with the `❯` marker, and the footer reads `enter to confirm · esc to cancel`.
- The Installed tab's search field reads `Search installed items…`, and the Built-in tab's reads `Search built-in plugins…`.

Added on 2026-12-20 by a third session with the first fixture, at 100 by 32, from text captures after each key and pictures of Discover and an installed plugin's page:

- With a search that matches nothing, Down moves the focus off the search field: the footer changes from `esc to clear` to `↑ to navigate · ←/→ to switch · / to search · esc to close`. A character typed then replaces the search: `zz`, Down, `a` gave `⌕ a`.
- Space on four rows, then `i`, closed the panel and printed `✓ Installed 4 plugins. Plugins are now active.`
- `Uninstall` on the third of four rows of Installed returned to the list with the focus on the row that took its place, `study-04`, not on the first row.
- The page of a marketplace with no plugin, the unreachable `Anthropic Directory`, still lists `Browse plugins (0)`, with `Update marketplace (last updated 12/31/1969)` and `Turn off (plugins installed from it stay installed)`. Enter on `Browse plugins (0)` closed the panel and printed the `Couldn't load marketplace` error in the transcript.
- The page of a plugin that is not installed has no `Scope:` and no `Status:` field. It shows the name, `Marketplace:`, the description, `Will install:` with `Components will be discovered at installation`, the warning, and the choices.

Added on 2026-12-20 by a fourth session with the first fixture, at 100 by 32, from text captures after each key and each mouse report:

- With the search field empty and the keyboard in it, after `/`, the footer reads `↓ to navigate · ←/→ to switch · esc to go back`. Right then switches to the Installed tab. Left and Right move the insertion point only when the field has text.
- A click on a plugin row while the search field has the keyboard moves the focus to that row: the `❯` marker moves to it, and the footer returns to `↑/↓ to navigate · ←/→ to switch · space to toggle · / to search · enter to select · esc to close`.
- With one row checked, the footer reads `←/→ to switch · space to toggle · i to install 1 · / to search · enter to select · esc to close`. Enter still opens the details of the focused row. Escape from there returns to the list with the check kept and the focus on the same row, the fourth. Escape on the list then closes the panel, with the row still checked.

Added on 2026-12-20 by a fifth session with the first fixture and a second local marketplace of 3 plugins, added through the panel, at 100 by 32, from text captures after each key:

- In the Add marketplace form, Escape with text in the field returns to Marketplaces at once: `abc`, Escape gave the Marketplaces list with the focus on `+ Add marketplace`. The footer of the form reads `enter to add · esc to cancel` with and without text.
- After an add, Escape from the new marketplace's plugin list opens that marketplace's page. Escape from there returns to Marketplaces with the focus on the new marketplace.
- On a marketplace's page the footer reads `↑/↓ to navigate · enter to select · esc to go back`, and Left does nothing. The three actions stop at both ends: Down on `Remove marketplace` stays there, and Up on `Browse plugins` stays there.
- With two marketplaces, Ctrl+S on Discover moves the focus to the first row of the new list: with the focus on `study-02`, Ctrl+S showed only `tui-study` with the `❯` marker on `study-01`.
- `d` on the row of a marketplace with no installed plugin opens `Remove marketplace second-market?` with only `Yes, remove` and `No, cancel`. `Yes, remove` closed the panel and printed `✔ Removed 1 marketplace`, and `/reload-plugins` ran by itself. So no list stayed open to show where the focus goes.

Added on 2026-12-20 by a sixth session with the first fixture, at 100 by 32, 80 by 24, and 60 by 20, from text captures after each key:

- `Install for you, in this repo only (local scope)` closed the panel and printed `✓ Installed study-01. Plugin is now active.` Installed then lists the plugin under a `Local` heading, and its page reads `Scope:        local`.
- `Disable plugin` on an installed plugin's page returns to the Installed list with `✔ Turned off study-01. Applies when you close this menu.` under the search field, and the row reads `◯ study-01   Plugin  off · tui-study`. The page then offers `Enable plugin`, which returns to the list with `✔ Turned on study-01. Applies when you close this menu.`
- `Update now` on a plugin from a local folder that has no newer version closed the panel and printed `study-01 is already at the latest version (1.0.0).` `/reload-plugins` then ran by itself, after the off and on changes above.
- At 80 by 24, Discover shows four plugins under the warning, then `↓ 40 more`, and the footer reads `space to toggle · / to search · enter to select · esc to close`. At 60 by 20 the footer reads `space to toggle · / to search · esc to close`.
- Down three times on Discover, Right, then Left returned to Discover with the focus on the first row.

Added on 2026-12-20 by a seventh session with the first fixture, at 100 by 32, from text captures after each key and each mouse report, and pictures of Discover with the pointer over the list and of an installed plugin's page:

- One click on a choice of a plugin's install page selects it at once, with the focus on another choice: a click on `Install for you, in this repo only (local scope)`, with the `❯` marker on `Install for you (user scope)`, closed the panel and printed `✓ Installed study-01. Plugin is now active.`
- One click on an action of an installed plugin's page runs it at once: a click on `Back to plugin list`, with the marker on `Disable plugin`, returned to the Installed list.
- One click on an answer of the removal question selects it at once: with the marker moved to `Yes, remove`, a click on `No, cancel` returned to Marketplaces with the focus on `tui-study`.
- One click on a row of Marketplaces opens it, with the focus on another row: a click on `+ Add marketplace` opened the add form, and a click on `tui-study` opened that marketplace's page. A click on a row of Installed only moves the focus, and a second click on it does nothing more. A click on `All 13 built-in plugins →` moves the focus to it.
- A marketplace's page gives the count of its plugins and the names of the installed ones: `Available:  45 plugins`, and `Installed:  study-01` with one plugin installed, then `Installed:  study-02, study-03, study-04, study-01` with four.
- With plugins in two scopes, Installed shows a `Local` heading with its row, a blank row, then a `User` heading with its rows.

Added on 2026-12-20 by an eighth session with the first fixture, at 100 by 32, from text captures after each key and each mouse report. `/tui` reported `Current renderer: fullscreen`:

- Marketplaces has no search field. With the focus on `+ Add marketplace`, a typed `x` and then `/` changed nothing on the screen, and the footer stayed `↑/↓ to navigate · ←/→ to switch · enter to select · esc to close`. A typed `x` on Errors changed nothing either.
- One click on `Update now`, with the `❯` marker on `Disable plugin`, ran it at once: the panel closed, the transcript read `study-01 is already at the latest version (1.0.0).`, and `/reload-plugins` ran by itself.

Added on 2026-12-20 by a ninth session with the first fixture, at 100 by 32, 80 by 24, and 60 by 20, from text captures after each key and each mouse report, and a picture of Discover with the pointer over the list. `/tui` reported `Current renderer: fullscreen`:

- Enter in the Add marketplace form with nothing typed keeps the form open and adds `✘ Enter a marketplace source` under the field. The field then still shows the example `anthropics/claude-plugins-official`.
- Escape from a marketplace's page returns to Marketplaces with the focus on that marketplace's row, and End on the page moves the focus to its last action.
- With three plugins checked and the focus on a fourth, unchecked row, `i` installed only the three: the panel closed and the transcript read `✓ Installed 3 plugins. Plugins are now active.`

Added on 2026-12-20 by a tenth session with the first fixture, at 100 by 32, 80 by 24, and 60 by 20, from text captures after each key. `/tui` reported `Current renderer: fullscreen`:

- On a marketplace's page, Down from the last action and Up from the first action stay there, and Home moves the focus to the first action. On the Marketplaces list, Home and End move the focus to the first and the last row.

Added on 2026-12-20 by an eleventh session with the first fixture, at 100 by 32, 80 by 24, and 60 by 20, from text captures after each key and pictures of Discover and an installed plugin's page. `/tui` reported `Current renderer: fullscreen`:

- An installed plugin's page folds its text and keeps its six actions on the screen. At 80 by 24 it shows the fields, the description, and `Installed components:`, then `… +1 line · pageup/pagedown to scroll`. At 60 by 20 it shows the name, `Status:`, `Marketplace:`, and `Scope:` with `↓` at the right edge of the last row, then `… +6 lines · pageup/pagedown to scroll`, and the footer reads `←/→ to switch · enter to select · esc to go back`.
- At 60 by 20, Marketplaces wraps the error of the unreachable directory to four rows, then shows `+ Add marketplace`, the two rows of `⚠ Anthropic Directory   not loaded`, and `↓ 1 more`. Its footer reads `←/→ to switch · enter to select · esc to close`. The page of that directory shows its three fields, the wrapped error, and three actions, and no footer row fits.
- At 60 by 20, Installed keeps one row for each plugin and its footer wraps to two rows: `space to toggle · f to favorite · / to search · esc to` and `close`.
- `Uninstall` on the page of a plugin that was turned off asks nothing either, and the list returns with `✔ Uninstalled study-01. Applies when you close this menu.` and the focus on the row that took its place.

Added on 2026-12-20 by a twelfth session with the first fixture, at 100 by 32 and 60 by 20, from text captures after each key and a picture of Discover. `/tui` reported `Current renderer: fullscreen`:

- On the page of the local marketplace, which has three actions and no auto-update action, Enter on `Update marketplace (last updated 12/20/2026)` keeps the page. `✔ Updated 1 marketplace` appears between the fields and the actions, and the focus stays on `Update marketplace`. Escape then returns to Marketplaces with the focus on that marketplace's row, which reads `updated 3s ago`.
- On Marketplaces, with a row marked `will update` by `u`, Enter closes the panel. The transcript reads `✔ Updated 1 marketplace` under `/plugin`, and then `/reload-plugins` runs by itself and prints its `Reloaded:` line. With the focus moved to `+ Add marketplace`, the mark and `1 marketplace to update` stay, and the footer reads `↑/↓ to navigate · ←/→ to switch · enter to select · esc to cancel`.
- On Discover with a search that matches nothing, Enter moves the focus off the search field, and the footer reads `↑ to navigate · ←/→ to switch · / to search · esc to close` at 100 by 32 and `←/→ to switch · / to search · esc to close` at 60 by 20. Escape then closes the panel with the search still typed.
- At 60 by 20, Escape on a plugin's install page returns to Discover.

Added on 2026-12-20 by a thirteenth session with the first fixture, at 100 by 32 and 60 by 20, from text captures after each key and a picture of Discover. `/tui` reported `Current renderer: fullscreen`:

- On Installed, Enter on `All 13 built-in plugins →` moves to the Built-in tab, with the focus on its first row. Left then returns to Installed with the focus on the first plugin.
- On Installed with one plugin, the footer reads `←/→ to switch · space to toggle · f to favorite · / to search · enter to select · esc to close`, without `↑/↓ to navigate`, although Down moves to `All 13 built-in plugins →`.

Added on 2026-12-20 by a fourteenth session with the first fixture, at 100 by 32 and 60 by 20, from text captures after each key and a picture of Discover. `/tui` reported `Current renderer: fullscreen`:

- With the keyboard already in Discover's search field, `/` is text. `/` typed twice from the list gave `⌕ /`, `No plugins match "/"`, and the footer `esc to clear`. `a` and `/` then gave `⌕ /a/`.
- At 60 by 20, the page of the local marketplace wraps `Source:` to two rows, with the second row under the value, and keeps `Available:`, the three actions, and the footer `↑/↓ to navigate · enter to select · esc to go back`. Its `Browse plugins` list shows three plugins, then `↓ 42 more`, and the footer reads `space to toggle · / to search · esc to go back`.
- At 60 by 20, the install page of a plugin that was opened from that list shows only the trust warning and the four choices. `↑` is at the right edge of the warning's first row and `↓` at the right edge of `Not now`, `Install for all collaborators on this repository` wraps and its second row reads `(project scope)`, and no footer row fits.

Added on 2026-12-20 by a fifteenth session with the first fixture, at 100 by 32, from text captures after each key and a picture of a marketplace's plugin list. `/tui` reported `Current renderer: fullscreen`:

- In a marketplace's `Browse plugins` list with the focus on its first, unchecked row, the footer reads `←/→ to switch · space to toggle · / to search · enter to select · esc to go back`, without `↑/↓ to navigate`. With two rows checked it reads `space to toggle · i to install 2 · / to search · enter to select · esc to go back`, without `←/→ to switch` too. On an installed row it reads `↑/↓ to navigate · ←/→ to switch · / to search · enter to select · esc to go back`.
- Right from that list leaves it and switches to the Installed tab. The next visit to Marketplaces starts on its own list, with the focus on `+ Add marketplace`.
- With the keyboard in Discover's empty search field, after `/`, Tab switches to the Installed tab, as Right does. With `st` in the field, Tab changes nothing: the field keeps its text and the footer still reads `↓ to navigate · esc to clear`. Shift+Tab from the list of Installed returns to Discover.
- In the picture, the name of the focused row and `❯` are in the accent color, `✔` is green, and `installed` and the descriptions are dim. The `Discover` tab stays highlighted in the tab row while the list of a marketplace shows.

Added on 2026-12-20 by a sixteenth session with the first fixture, at 100 by 32, from text captures after each key and after each mouse report, with the press and the release sent as separate reports. `/tui` reported `Current renderer: fullscreen`:

- A failed add keeps the Add marketplace form open, with the keyboard still in the field. `/nope/none-such-folder` and Enter added `✘ Path does not exist: /nope/none-such-folder` under the field. Backspace twice then gave `> /nope/none-such-fold`, and a typed `x` gave `> /nope/none-such-foldx`. The error kept its first text while the field changed, and the next Enter replaced it with `✘ Path does not exist: /nope/none-such-foldx`. The footer stayed `enter to add · esc to cancel`.
- The panel acts on the release of the mouse button, and not on the press. A press on the `Installed` tab changed nothing on the screen, and the release on the same tab switched to it. A press on the `Built-in` tab with the release on an empty part of the panel switched nothing. On Marketplaces, a press on the `tui-study` row with the release elsewhere changed nothing, and a press and a release on that row opened the marketplace's page.

In a seventeenth session on 2026-12-20 (fullscreen, 100 by 32, 45 local plugins), a press on Installed at (25, 5) followed by a release on Built-in at (38, 5) switched Discover to Built-in twice. The field read `Search built-in plugins…`. With a drag report at (38, 5) between the press and release, Discover stayed open with `Search plugins…`. These were separate tmux mouse reports. A release on another tab without a motion report can therefore activate that tab.

In an eighteenth session on 2026-12-20 (fullscreen, 100 by 32, 45 local plugins, study-01 installed), Space, `zzz`, Enter on Discover showed `No plugins match "zzz"`. The footer still offered `i to install 1` alongside `/ to search` and `esc to close`.

In the nineteenth study on 2026-12-20 (fullscreen, 45 local plugins), pressing `i` after Space, `zzz`, Enter at 100 by 32 installed the hidden selection and closed the panel. Installed then listed study-01. On Add marketplace, the empty-source error stayed visible after typing `x`. At 60 by 20, Down and Home followed by a separately typed `/` kept the leading slash of an absolute path.

In the twentieth study on 2026-12-20 (fullscreen, 45 local plugins), Add marketplace kept `> /` after Enter at 80 by 24 and 60 by 20 and reported `Marketplace file not found at /.claude-plugin/marketplace.json`. At 100 by 32, Down and Page Up followed by `/` and `tmp/no-path-here` preserved the absolute path. Corrections after Enter left the original error visible.

In session 21 on 2026-12-20 (fullscreen, 45 local plugins), Add marketplace kept `//` and `///` editable after a failed add. The error still named `/.claude-plugin/marketplace.json` and wrapped onto two lines at 60 by 20.

Session 22 on 2026-12-20 (fullscreen, 45 local plugins) showed `ctrl+y to paste deleted text` after a cut. At 80 by 24 in Discover, Ctrl+W twice and Ctrl+Y restored `one two three`. Ctrl+Y in Add marketplace then inserted `two three`. In Discover, `study-1`, Left, Ctrl+K, Ctrl+U and Ctrl+Y restored `study-1`. Another Ctrl+Y repeated it. Ctrl+Y did nothing on a list row.

Session 23 on 2026-12-20 (fullscreen, 45 local plugins) tested Add marketplace and Discover. In `abcd`, Ctrl+B, Ctrl+K, Ctrl+Y, Ctrl+A, Ctrl+F, X, Ctrl+E and Y gave `aXbcdY`. Alt+B/F and Ctrl or Alt with Left/Right moved by word. Alt+Backspace on `aa foo_bar.cc/dd` stopped in turn after `/`, `.`, `_` and the space. Ctrl+W cut to the space in one step. Alt+D cut forward by word. Alt+Delete cut to the end, Ctrl+Delete removed one character, and Ctrl+Y restored consecutive cuts. An empty cut broke the sequence. Ctrl+D in Discover showed `ctrl+d again to close`.

Session 24 on 2026-12-20 (fullscreen, 45 local plugins) confirmed ten cuts in Discover. After 65 cuts, Ctrl+Y and repeated Alt+Y showed `r65` through `r56` and wrapped around. Typing or moving the caret ended cycling. Ctrl+Y always pasted the newest cut. In Add marketplace, Shift with movement or deletion made no selection. Alt+Home/End worked like Home/End. Ctrl+Home/End did nothing. Ctrl+Backspace (`CSI 127;5u`) cut like Alt+Backspace. Two Ctrl+D presses closed Discover, Add marketplace and the unrelated Help panel. The main prompt offered to exit instead.

Session 25 on 2026-12-20 (fullscreen, 45 local plugins) verified that typing `abcd`, Home, X, End and Y in Add marketplace and Discover produced `XabcdY`. A click on blank space in Add marketplace between Ctrl+Y and Alt+Y kept the previous cut available. A blank click between two Ctrl+W presses still let Ctrl+Y restore both words.

Session 26 on 2026-12-20 (fullscreen, 45 local plugins) compared modified Home and End sent as `CSI 1;m~` and `CSI 4;m~` or `CSI 7;m~` and `CSI 8;m~`. In Add marketplace, `m=1..4` moved the caret and `m=5..8` left it in place. In Discover, `m=6..8` also moved it. At 100 by 32 after typing `abcd`, `CSI 1;6~` and X gave `Xabcd` in Discover and `abcdX` in Add marketplace.

Session 27 on 2026-12-20 (fullscreen, 45 local plugins) found that `CSI 1;mH` and `CSI 1;mF` follow the same field rules as the numeric forms of Home and End. In `aa/bbdd`, two Lefts, `CSI 3;m~` and X gave `aa/bbXd` in Discover for all `m=1..8`. In Add marketplace this gave `aa/bbX` for `m=3,4,7,8` and `aa/bbXd` otherwise. For `CSI 127;mu`, both fields gave `aa/bXdd` for `m=1,2` and `aa/Xdd` for `m=3..8`. Alt+D and Ctrl+W agreed between fields.

Session 28 on 2026-12-20 (fullscreen, 45 local plugins) checked the cut buffer at 80 by 24. After `save`, Ctrl+U, `abcd`, Left twice, Alt+Delete and Ctrl+Y, Discover showed `absaved` and Add marketplace showed `abcd`. Only Add marketplace replaced the latest cut.

Not observed: a remote marketplace, a plugin update that has work to do, `/tui classic`, and a light theme.

## 2.1.352 (2026-12-18)

Fixture: the 45-plugin local marketplace of `study.sh`, no network, dummy API key. Terminal: tmux 3.8a, 100 by 32 and 80 by 24. Renderer: `/tui` reported `fullscreen`. Mouse input was sent as terminal mouse reports, not with a real pointer.

- With an API key in the environment, the first screen asks whether to use it. The focus starts on `No (recommended)`.
- `/plugin` opens on Discover. The tab row reads Plugins, then Discover, Installed, Built-in, Marketplaces, Errors.
- Discover shows a search field with a `⌕` glyph and the placeholder `Search plugins…`, then one warning that the official directory could not be reached.
- Each plugin takes two rows: a `[ ]` checkbox, the name, and the marketplace name on the first, the description on the second. The focused row has a `❯` marker.
- At 100 by 32 the list shows 9 plugins and `↓ 36 more`. At 80 by 24 it shows 4 plugins and `↓ 41 more`.
- The footer at 100 by 32 reads `↑/↓ to navigate · ←/→ to switch · space to toggle · / to search · enter to select · esc to close`. At 80 by 24 it drops the first two items.
- An idle capture shows no scrollbar, and keys never show one. It shows only while the pointer is over the list rows, the `N more` rows included, and only when the list has more entries than fit. Moving off the list hides it, and the list keeps its position.
- The scrollbar takes one column, with three empty columns to its right: `↑` on the first list row, `↓` on the last, a `│` track, and a `┃` thumb. For 45 plugins the thumb was 3 cells of 17 at 100 by 32 and 1 cell of 8 at 80 by 24. The arrows and the track are gray, and the thumb has the default text color.
- One wheel notch, or one short click on an arrow, moves the list by one plugin, which is two screen rows. A held arrow repeats. A click on the track moves the thumb to that cell. A drag of the thumb scrolls while the button is down, to the last entry.
- A click on a plugin row moves the focus to it. It toggles nothing and opens nothing. A click on the `↓ N more` row moves the list to its end.
- After `/tui classic`, Claude Code asks for no mouse reports and the list shows no scrollbar.

## 2.1.348 (2026-12-16)

Fixture: a local marketplace of 45 plugins. Renderer: fullscreen.

- The plugin list showed its scrollbar, with an arrow at each end, only while the pointer was over the list. Moving off the list hid it.
- One click on the down arrow moved the list by one row. Page Down moved it by a page. Dragging the thumb reached the last entries.
- At 80 by 24 the list showed fewer rows and the help line was shorter.
- Action labels included `Disable plugin` and `Update now`.
- Escape in a focused search field with text cleared the text. Escape in an empty search field returned to the results. Escape with the focus on the result list closed the root view.
