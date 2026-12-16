# Choice controls

Research and revision: 2026-12-16.

The terminal `dialog` implementation renders checklists with square brackets and
radiolists with parentheses. Its default selected character is `*`, so its
defaults are `[*]` and `(*)`. This sketch retains the user's `x` mark and adopts
the delimiter distinction: `[x]` / `[ ]` versus `(x)` / `( )`.
Source: [dialog checklist implementation](https://github.com/ThomasDickey/dialog-snapshots/blob/master/checklist.c),
`print_item` and `dlg_checklist`.

Radio groups permit one selection. Arrow keys move and select. Checkboxes toggle
independently with Space. These semantics are also documented in the
[WAI radio pattern](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) and
[checkbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/).

The marketplace filter uses a bounded multiple-selection list because an inline
row of choices does not scale. Search narrows visible rows without changing the
selection. Up/Down move the cursor; Space toggles a row; Home/End and Page Up/Down
move through a long list; Enter finishes filtering. Square markers express
independent selection, while a separate cursor shows keyboard focus. These
navigation keys also appear in `dialog`'s checklist bindings.

Select all and Clear selection apply to all marketplaces, including those hidden
by the search. The selected count refers to the full list. No selection means no
matching plugins. Selecting several marketplaces combines them with OR, then
intersects that result with the other filters. All marketplaces is the default.
The Many marketplaces scenario contains 31 mock entries and sample plugins to
exercise these behaviors. Neither searching nor selecting invokes commands.

TUI-S16 adds pagination to the selector, and TUI-S17 makes its capacity depend on
available terminal height. Previous / Next and Page Up / Page Down change pages.
Arrow navigation and Home/End cross page boundaries; selections persist across
pages and searches. TUI-S18 adds the draggable scrollbar and its arrow controls.

The browser prototype uses native buttons with listbox/option semantics and
custom arrow handling. Native Tab navigation still visits its rows; production
TUI focus traversal must be verified in the terminal harness. The sketch does
not settle duplicate marketplace identities across scopes or how multiple
marketplace filters map to the existing command parser. That mapping belongs in
the production design; no command behavior changes in this revision.
