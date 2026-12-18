# Claude Code observation log

What each observed Claude Code version showed in its `/plugin` interface, newest first. An entry is evidence for its own version, fixture, and terminal size, and for nothing else.

When the installed version differs from the newest entry, observe again and add a section above it. Do not edit an older section to match a newer version. Give each section the version from `claude --version`, the date, the fixture, the renderer that `/tui` reported, and the terminal sizes. Write what you saw, and how: keys, mouse, text capture, or picture.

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
