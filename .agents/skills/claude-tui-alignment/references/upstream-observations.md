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
