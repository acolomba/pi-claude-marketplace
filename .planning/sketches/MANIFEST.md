# Sketch manifest

## Design direction

Rewrite the plugin browser around Claude Code's tab, list, and detail navigation.
Keep Pi's command semantics, two scopes, configuration layers, compatibility
information, and status glyphs. Every command and option must eventually have
a navigable UI equivalent. Build and review interactive mockups before changing
the production TUI.

## Reference points

- Claude Code 2.1.346, observed interactively on 2026-12-16 with isolated fixtures.
- The existing `edge/router.ts` and `edge/flag-catalog.ts` command contracts.
- The status glyphs in `shared/notification-grammar.ts`.
- The real-terminal harness and `features/plugin/browse.feature`.

## Accepted choices

| ID | Choice | Basis |
| --- | --- | --- |
| TUI-S01 | Name the discovery tab Search. | User, 2026-12-16. |
| TUI-S02 | Keep the browser open after operations. Escape goes back and closes it at the root. | User, 2026-12-16. This deliberately differs from the observed Claude install flow. |
| TUI-S03 | Offer Reload now inside the browser, prominently when activation is pending. | User, 2026-12-16. Automatic reopening after reload remains unverified. |
| TUI-S04 | Offer bootstrap when the official marketplace is absent. | User, 2026-12-16. Marketplaces and Search provide the entry. |
| TUI-S05 | Start with Search, Installed, Marketplaces, Changes, Messages, and Settings. | The user approved proceeding with this structure. TUI-S15 replaces the original Errors tab with Messages. |
| TUI-S06 | Preselect pruning unused dependencies in the browser's uninstall form. Allow the user to turn it off. | User, 2026-12-16. The browser explicitly supplies `--prune`; this does not change the typed command's default. |
| TUI-S07 | Use inline `(x)` / `( )` for exclusive choices and `[x]` / `[ ]` for independent toggles. Scope and configuration are exclusive groups. | User correction, 2026-12-16, superseding uniform square markers. Terminal `dialog` uses round/square delimiters for this distinction. No dropdowns in the depicted product UI. |
| TUI-S08 | Use the command name Autoapply in the UI and its results. | User, 2026-12-16. |
| TUI-S09 | Keep variant names outside the depicted browser. Retain the Filters button. | User feedback and clarification, 2026-12-16. |
| TUI-S10 | Choose marketplace filters in a searchable, bounded multiple-selection list. Arrows move focus; Space toggles; searching preserves all selections. | User, 2026-12-16: a marketplace list can be long. Select all and Clear selection affect the full list; an empty selection yields no results. |
| TUI-S11 | Show temporary feedback at the bottom, immediately before help. Collapse the area when empty. Dismiss feedback on the next interaction, or after about 10 seconds if idle; new feedback replaces the previous message. | User correction, 2026-12-16: interaction dismisses the message rather than restarting its timer. Operation progress lasts until completion. Error records and reload notices remain persistent. |
| TUI-S12 | Remove the result-limit control. Make all matching results reachable with Previous / Next and Page Up / Page Down, with page and result-range indicators. | User, 2026-12-16. Returning from details preserves the page; search and filter changes start at page one. TUI-S17 replaces the initial fixed page sizes. |
| TUI-S13 | Replace the standalone π with the chosen 16 × 12 logo at the top right, with an eight-column × three-row footprint. Draw menus over it without reserving space or truncating menu text; restore exposed logo cells when menus move or close. Use SVG geometry in the HTML mockup so unsupported octant glyphs cannot break the image. | User request and screenshot correction relayed by the logo thread, 2026-12-16. Colors: `#D40000` light and `#FF5252` dark. Exact artwork and terminal glyph constraints are recorded in `001-plugin-browser/LOGO.md`. |
| TUI-S14 | Read/list/filter scope choices are All, Project, User, defaulting to All. Each view remembers its own selection. Configuration-writing actions target a specific scope. | User, 2026-12-16, explicitly including Installed and Changes. Applies to Search, Installed, Marketplaces, Changes, and Messages; Settings retains its configuration target. |
| TUI-S15 | Rename Errors to Messages. Show a numeric indicator when nonempty, with `100+` only above 100. Keep message history after temporary feedback disappears. | User, 2026-12-16. The prototype retains operation results and validation/download errors, with Retry on recoverable errors and Dismiss on each entry. The indicator counts all retained messages, independent of the scope filter. |
| TUI-S16 | Paginate data lists generally, including Messages, marketplaces, and marketplace selection. Use the same Previous / Next and Page Up / Page Down behavior, preserving filters and selections across pages. | User, 2026-12-16. Empty/single-page lists omit paging controls; filtered lists start on page one. Removing the last item on a page returns to the last valid page. The Messages badge counts the full history. |
| TUI-S17 | Derive page capacity from available terminal height and rendered row heights, including wrapped text and surrounding controls. Recalculate on resize, preserving the focused item where possible. | User, 2026-12-16. The prototype offers 24/32/40 terminal-row previews. Filters use a dedicated view so the controls fit short terminals. An undersized view offers a resize/close-filters prompt instead of scrolling or clipping. |
| TUI-S18 | Long lists have a right-edge scrollbar with a draggable thumb and up/down arrow buttons. Arrows move one row; Page Up/Down and Previous/Next move one visible page. Dragging and track clicks position the viewport by row. | User correction, 2026-12-16. Thumb arrow keys also move one row; Home/End reach the bounds. The scrollbar disappears when all entries fit. |

These are sketch records. They do not amend the runtime contract or claim that
implementation is complete.

## Sketches

| # | Name | Design question | Winner | Tags |
| --- | --- | --- | --- | --- |
| 001 | Plugin browser | Put installation options on a separate screen or alongside plugin details? | Pending user feedback | navigation, terminal, scope, install |

## Next design questions

1. How should selections and bulk operations work across marketplaces and scopes?
2. How should component-level support, collisions, and soft dependencies appear?
3. How should long operations, partial failures, recovery, and reload behave in Pi?

## Terminal prototype follow-up

- TUI-S19: Remove “Use a local path to avoid a download.” (user, 2026-12-16).
- TUI-S20: Use a real terminal for the next review. The native component is in
  `../spikes/029-plugin-browser-terminal/`; xterm.js displays its real PTY output.
- TUI-S21: Use User/Base for new writes, retaining the scope of an installed record
  for its actions. This follows typed-command defaults and the current Claude
  observation; the user authorized autonomous decisions, 2026-12-16.
- TUI-S22: Use the separate options screen for the terminal prototype. The
  independent review favors it at 80×24. Keep the HTML alternatives as design history.

The separate agent's live observations, documentation references, coverage audit
and recommendations are in `../spikes/029-plugin-browser-terminal/DESIGN-REVIEW.md`.
